import tempfile
import unittest
from pathlib import Path
from unittest import mock

import pymupdf as fitz
from PIL import Image

try:
    from ocr import extractor as extractor_module
    from ocr.extractor import (
        OCRInputError,
        OCRProcessingError,
        extract_text,
        run_ocr,
    )
except ImportError:  # Running from inside the ocr/ directory.
    import extractor as extractor_module  # type: ignore
    from extractor import (  # type: ignore
        OCRInputError,
        OCRProcessingError,
        extract_text,
        run_ocr,
    )


def make_payload(texts, scores=None, boxes=None):
    return {
        "res": {
            "rec_texts": list(texts),
            "rec_scores": list(scores or [0.9] * len(texts)),
            "rec_boxes": list(
                boxes or [[10, 10, 100, 25]] * len(texts)
            ),
        }
    }


class FakeEngine:
    """Deterministic stand-in for PaddleOCR."""

    def __init__(self, payloads=None, error=None):
        self.payloads = (
            payloads if payloads is not None else [make_payload(["15.0"])]
        )
        self.error = error
        self.calls = []

    def predict(self, input=None):
        self.calls.append(input)

        if self.error is not None:
            raise self.error

        index = min(len(self.calls) - 1, len(self.payloads) - 1)
        return [self.payloads[index]]


class TestExtractor(unittest.TestCase):

    def setUp(self):
        self.temp_dir = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp_dir.cleanup)
        self.root = Path(self.temp_dir.name)

    def create_image(self, name="report.png", mode="RGB"):
        path = self.root / name
        Image.new(mode, (120, 80), color="white").save(path)
        return path

    def create_pdf(self, name="report.pdf", pages=1, text="CBC"):
        path = self.root / name
        document = fitz.open()

        for index in range(pages):
            page = document.new_page(width=300, height=200)
            if text:
                page.insert_text((20, 40), f"{text} page {index + 1}")

        document.save(str(path))
        document.close()
        return path

    # ------------------------------------------------------------------
    # Images
    # ------------------------------------------------------------------

    def test_png_extraction_preserves_boxes_and_confidences(self):
        path = self.create_image("report.png")
        engine = FakeEngine([
            make_payload(
                ["Haemoglobin", "15.0"],
                scores=[0.98, 0.91],
                boxes=[[10, 10, 90, 25], [150, 10, 190, 25]],
            )
        ])

        result = extract_text(str(path), engine=engine)

        self.assertEqual(result["file"], "report.png")
        self.assertEqual(result["file_type"], "png")
        self.assertEqual(result["total_pages"], 1)
        self.assertEqual(result["total_lines"], 2)
        self.assertEqual(result["extracted_lines"][0]["page"], 1)
        self.assertEqual(
            result["extracted_lines"][1]["bounding_box"],
            [150.0, 10.0, 190.0, 25.0],
        )
        self.assertAlmostEqual(
            result["extracted_lines"][1]["confidence"], 0.91
        )

    def test_jpg_extraction(self):
        path = self.create_image("report.jpg")
        engine = FakeEngine([make_payload(["15.0"])])

        result = extract_text(str(path), engine=engine)

        self.assertEqual(result["file_type"], "jpg")
        self.assertEqual(result["total_lines"], 1)

    def test_quadrilateral_boxes_are_normalised(self):
        path = self.create_image("report.png")
        engine = FakeEngine([{
            "res": {
                "rec_texts": ["A"],
                "rec_scores": [0.9],
                "rec_boxes": [
                    [[10, 20], [60, 20], [60, 40], [10, 40]]
                ],
            }
        }])

        result = extract_text(str(path), engine=engine)

        self.assertEqual(
            result["extracted_lines"][0]["bounding_box"],
            [10.0, 20.0, 60.0, 40.0],
        )

    def test_corrupted_image_is_rejected(self):
        path = self.root / "broken.png"
        path.write_bytes(b"this is not an image")

        with self.assertRaises(OCRInputError):
            extract_text(str(path), engine=FakeEngine())

    def test_invalid_image_does_not_initialise_ocr_engine(self):
        path = self.root / "broken.png"
        path.write_bytes(b"this is not an image")

        with mock.patch.object(
            extractor_module,
            "get_ocr_engine",
            side_effect=AssertionError("engine must not be initialised"),
        ):
            with self.assertRaises(OCRInputError):
                extract_text(str(path))

    def test_blank_image_warns(self):
        path = self.create_image("blank.png")
        engine = FakeEngine([make_payload([])])

        result = extract_text(str(path), engine=engine)

        self.assertEqual(result["total_lines"], 0)
        self.assertTrue(
            any(
                warning["code"] == "no_text_detected"
                for warning in result["warnings"]
            )
        )

    # ------------------------------------------------------------------
    # PDFs
    # ------------------------------------------------------------------

    def test_single_page_pdf(self):
        path = self.create_pdf("single.pdf", pages=1)
        engine = FakeEngine([make_payload(["15.0"])])

        result = extract_text(str(path), engine=engine)

        self.assertEqual(result["file_type"], "pdf")
        self.assertEqual(result["total_pages"], 1)
        self.assertEqual(result["total_lines"], 1)
        self.assertEqual(result["extracted_lines"][0]["page"], 1)
        self.assertTrue(str(engine.calls[0]).endswith(".png"))

    def test_multipage_pdf_preserves_page_numbers(self):
        path = self.create_pdf("multi.pdf", pages=2)
        engine = FakeEngine([
            make_payload(["page one"]),
            make_payload(["page two"]),
        ])

        result = extract_text(str(path), engine=engine)

        self.assertEqual(result["total_pages"], 2)
        self.assertEqual(
            [line["page"] for line in result["extracted_lines"]],
            [1, 2],
        )
        self.assertEqual(
            [line["text"] for line in result["extracted_lines"]],
            ["page one", "page two"],
        )

    def test_blank_pdf_page_warns(self):
        path = self.create_pdf("blank.pdf", pages=1, text=None)
        engine = FakeEngine([make_payload([])])

        result = extract_text(str(path), engine=engine)

        self.assertEqual(result["total_pages"], 1)
        self.assertTrue(
            any(
                warning["code"] == "page_no_text_detected"
                for warning in result["warnings"]
            )
        )

    def test_pdf_page_limit_is_enforced(self):
        path = self.create_pdf("long.pdf", pages=3)

        with self.assertRaises(OCRInputError):
            extract_text(
                str(path), engine=FakeEngine(), max_pages=2
            )

    def test_corrupted_pdf_is_rejected(self):
        path = self.root / "broken.pdf"
        path.write_bytes(b"not a real pdf")

        with self.assertRaises(OCRInputError):
            extract_text(str(path), engine=FakeEngine())

    def test_password_protected_pdf_is_rejected(self):
        path = self.root / "locked.pdf"
        document = fitz.open()
        document.new_page()
        document.save(
            str(path),
            encryption=fitz.PDF_ENCRYPT_AES_256,
            owner_pw="owner",
            user_pw="user",
        )
        document.close()

        with self.assertRaises(OCRInputError):
            extract_text(str(path), engine=FakeEngine())

    # ------------------------------------------------------------------
    # Input handling
    # ------------------------------------------------------------------

    def test_unsupported_extension_is_rejected(self):
        path = self.root / "report.txt"
        path.write_text("Haemoglobin 15.0")

        with self.assertRaises(OCRInputError):
            extract_text(str(path), engine=FakeEngine())

    def test_missing_file_raises_file_not_found(self):
        with self.assertRaises(FileNotFoundError):
            extract_text(
                str(self.root / "missing.png"),
                engine=FakeEngine(),
            )

    def test_engine_failure_is_wrapped(self):
        path = self.create_image("report.png")
        engine = FakeEngine(error=RuntimeError("model crashed"))

        with self.assertRaises(OCRProcessingError):
            extract_text(str(path), engine=engine)

    def test_run_ocr_skips_empty_text(self):
        engine = FakeEngine([make_payload(["", "15.0"])])

        lines = run_ocr("ignored.png", 3, engine=engine)

        self.assertEqual(len(lines), 1)
        self.assertEqual(lines[0]["page"], 3)
        self.assertEqual(lines[0]["text"], "15.0")


if __name__ == "__main__":
    unittest.main(verbosity=2)
