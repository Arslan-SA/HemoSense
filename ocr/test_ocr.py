import json
import os
import unittest

try:
    from ocr.extractor import run_ocr
except ImportError:  # Running from inside the ocr/ directory.
    from extractor import run_ocr  # type: ignore


class _Payload:
    """Mimics a PaddleOCR result object exposing a ``json`` property."""

    def __init__(self, data):
        self._data = data

    @property
    def json(self):
        return self._data


class _CallablePayload:
    """Mimics a PaddleOCR result whose ``json`` attribute is callable."""

    def __init__(self, data):
        self._data = data

    @property
    def json(self):
        return lambda: json.dumps(self._data)


class _Engine:
    def __init__(self, results):
        self.results = results

    def predict(self, input=None):
        return self.results


class TestRunOCR(unittest.TestCase):

    def assert_single_line(self, lines):
        self.assertEqual(len(lines), 1)
        self.assertEqual(lines[0]["text"], "Haemoglobin 15.0")
        self.assertAlmostEqual(lines[0]["confidence"], 0.97)
        self.assertEqual(lines[0]["bounding_box"], [1.0, 2.0, 3.0, 4.0])
        self.assertEqual(lines[0]["page"], 1)

    def payload(self):
        return {
            "res": {
                "rec_texts": ["Haemoglobin 15.0"],
                "rec_scores": [0.97],
                "rec_boxes": [[1, 2, 3, 4]],
            }
        }

    def test_result_object_with_json_property(self):
        engine = _Engine([_Payload(self.payload())])
        self.assert_single_line(run_ocr("page.png", 1, engine=engine))

    def test_result_object_with_callable_json(self):
        engine = _Engine([_CallablePayload(self.payload())])
        self.assert_single_line(run_ocr("page.png", 1, engine=engine))

    def test_result_as_json_string(self):
        engine = _Engine([json.dumps(self.payload())])
        self.assert_single_line(run_ocr("page.png", 1, engine=engine))

    def test_result_as_plain_dict(self):
        engine = _Engine([self.payload()])
        self.assert_single_line(run_ocr("page.png", 1, engine=engine))

    def test_missing_scores_and_boxes_are_not_invented(self):
        engine = _Engine([{
            "res": {"rec_texts": ["5000"]},
        }])

        lines = run_ocr("page.pdf", 2, engine=engine)

        self.assertEqual(len(lines), 1)
        self.assertIsNone(lines[0]["confidence"])
        self.assertIsNone(lines[0]["bounding_box"])
        self.assertEqual(lines[0]["page"], 2)

    def test_empty_results(self):
        self.assertEqual(run_ocr("page.png", 1, engine=_Engine([])), [])

    @unittest.skipUnless(
        os.environ.get("RUN_REAL_OCR") == "1",
        "Set RUN_REAL_OCR=1 to run the real PaddleOCR sample test.",
    )
    def test_real_sample_smoke(self):
        from pathlib import Path

        sample = Path(__file__).with_name("samples") / "sample.png"
        lines = run_ocr(str(sample), 1)

        self.assertGreater(len(lines), 0)
        self.assertIn(
            "haemoglobin",
            " ".join(line["text"].lower() for line in lines),
        )


if __name__ == "__main__":
    unittest.main(verbosity=2)
