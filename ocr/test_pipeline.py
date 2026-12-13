
import json
import unittest
from pathlib import Path

try:
    from ocr.extractor import extract_text
    from ocr.parser import parse_cbc
except ImportError:  # Running from inside the ocr/ directory.
    from extractor import extract_text  # type: ignore
    from parser import parse_cbc  # type: ignore


class TestOCRPipeline(unittest.TestCase):

    def test_complete_pipeline(self):
        image_path = Path("samples/sample.png")

        self.assertTrue(
            image_path.exists(),
            "Sample CBC report not found."
        )

        # Step 1: Extract text using PaddleOCR.
        ocr_result = extract_text(str(image_path))

        self.assertGreater(
            ocr_result["total_lines"],
            0
        )

        # Step 2: Parse CBC parameters.
        parsed_result = parse_cbc(ocr_result)

        parameters = parsed_result["parameters"]

        # Step 3: Check required CBC parameters.
        expected_parameters = [
            "haemoglobin",
            "rbc",
            "mcv",
            "mch",
            "mchc",
            "pcv",
            "rdw",
            "tlc",
            "platelet_count"
        ]

        for parameter in expected_parameters:
            self.assertIn(
                parameter,
                parameters,
                f"Missing parameter: {parameter}"
            )

        # Step 4: Ensure output is valid JSON.
        json_output = json.dumps(parsed_result)
        json.loads(json_output)

        print("\nPipeline completed successfully.")
        print(json.dumps(parsed_result, indent=4))


if __name__ == "__main__":
    unittest.main(verbosity=2)

