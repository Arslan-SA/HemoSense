import io
import tempfile
import unittest
from pathlib import Path

from PIL import Image

try:
    from ocr.service import process_bytes, process_file
except ImportError:  # Running from inside the ocr/ directory.
    from service import process_bytes, process_file  # type: ignore


ROWS = [
    ("Haemoglobin", "15.0", "g/dL"),
    ("Total Leucocyte Count", "5000", "/cumm"),
    ("RBC Count", "5.0", "million/cumm"),
    ("MCV", "80.0", "fL"),
    ("MCH", "30.0", "pg"),
    ("MCHC", "37.5", "g/dL"),
    ("Hct", "40.0", "%"),
    ("RDW-CV", "12.0", "%"),
    ("Platelet Count", "300000", "/cumm"),
]


def make_payload(rows=ROWS):
    texts, scores, boxes = [], [], []
    y = 220

    for label, value, unit in rows:
        texts.extend([label, value, unit])
        scores.extend([0.99, 0.99, 0.99])
        boxes.extend([
            [40, y, 150, y + 15],
            [255, y, 300, y + 15],
            [540, y, 580, y + 15],
        ])
        y += 20

    return {
        "res": {
            "rec_texts": texts,
            "rec_scores": scores,
            "rec_boxes": boxes,
        }
    }


class FakeEngine:
    def __init__(self, payload=None):
        self.payload = payload or make_payload()

    def predict(self, input=None):
        return [self.payload]


def png_bytes():
    buffer = io.BytesIO()
    Image.new("RGB", (120, 80), color="white").save(buffer, "PNG")
    return buffer.getvalue()


class TestService(unittest.TestCase):

    def setUp(self):
        self.temp_dir = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp_dir.cleanup)
        self.root = Path(self.temp_dir.name)

    def write_image(self, name="report.png"):
        path = self.root / name
        path.write_bytes(png_bytes())
        return path

    def test_process_file_returns_standard_contract(self):
        path = self.write_image()

        result = process_file(str(path), engine=FakeEngine())

        self.assertEqual(result["status"], "success")
        self.assertFalse(result["review_required"])
        self.assertEqual(result["missing_parameters"], [])
        self.assertEqual(result["source"]["file"], "report.png")
        self.assertEqual(result["source"]["total_pages"], 1)

        haemoglobin = result["parameters"]["haemoglobin"]
        self.assertEqual(haemoglobin["value"], 15.0)
        self.assertEqual(haemoglobin["unit"], "g/dL")
        self.assertEqual(haemoglobin["page"], 1)
        self.assertIn("confidence", haemoglobin)
        self.assertIn("source_text", haemoglobin)

    def test_process_bytes_valid_image(self):
        result = process_bytes("report.png", png_bytes(), engine=FakeEngine())

        self.assertEqual(result["status"], "success")
        self.assertEqual(result["source"]["file"], "report.png")

    def test_empty_upload_returns_failure_document(self):
        result = process_bytes("report.png", b"", engine=FakeEngine())

        self.assertEqual(result["status"], "failed")
        self.assertEqual(result["warnings"][0]["code"], "empty_file")
        self.assertEqual(len(result["missing_parameters"]), 9)
        self.assertTrue(result["review_required"])

    def test_invalid_extension_returns_failure_document(self):
        result = process_bytes(
            "report.txt", b"Haemoglobin 15.0", engine=FakeEngine()
        )

        self.assertEqual(result["status"], "failed")
        self.assertEqual(result["warnings"][0]["code"], "invalid_file")

    def test_missing_file_returns_failure_document(self):
        result = process_file(
            str(self.root / "missing.png"), engine=FakeEngine()
        )

        self.assertEqual(result["status"], "failed")
        self.assertEqual(result["warnings"][0]["code"], "file_not_found")

    def test_corrupted_image_returns_failure_document(self):
        path = self.root / "broken.png"
        path.write_bytes(b"not an image")

        result = process_file(str(path), engine=FakeEngine())

        self.assertEqual(result["status"], "failed")
        self.assertEqual(result["warnings"][0]["code"], "invalid_file")

    def test_oversized_upload_is_rejected(self):
        result = process_bytes(
            "report.png", b"x" * 50, engine=FakeEngine(), max_bytes=10
        )

        self.assertEqual(result["status"], "failed")
        self.assertEqual(
            result["warnings"][0]["code"], "file_too_large"
        )

    def test_ocr_output_contains_no_clinical_interpretation(self):
        result = process_file(
            str(self.write_image()), engine=FakeEngine()
        )

        serialized = repr(result).lower()

        for forbidden in ("severity", "anaemia", "anemia", "diagnosis"):
            self.assertNotIn(forbidden, serialized)

        # Values are plain, editable data that the backend can correct.
        result["parameters"]["haemoglobin"]["value"] = 14.2
        self.assertEqual(
            result["parameters"]["haemoglobin"]["value"], 14.2
        )

    def test_partial_report_is_review_required(self):
        path = self.write_image()
        payload = make_payload([
            ("Haemoglobin", "15.0", "g/dL"),
        ])

        result = process_file(
            str(path), engine=FakeEngine(payload)
        )

        self.assertEqual(result["status"], "review_required")
        self.assertTrue(result["review_required"])
        self.assertIn("haemoglobin", result["parameters"])
        self.assertEqual(len(result["missing_parameters"]), 8)


if __name__ == "__main__":
    unittest.main(verbosity=2)
