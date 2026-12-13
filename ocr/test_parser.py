import unittest

try:
    from ocr.parser import (
        _strip_noise,
        extract_numbers,
        find_label,
        parse_cbc,
    )
except ImportError:  # Running from inside the ocr/ directory.
    from parser import (  # type: ignore
        _strip_noise,
        extract_numbers,
        find_label,
        parse_cbc,
    )


class TestCBCParser(unittest.TestCase):

    def make_line(self, text, confidence=0.99, y=100, x1=250):
        return {
            "text": text,
            "confidence": confidence,
            "page": 1,
            "bounding_box": [x1, y, x1 + 50, y + 15]
        }

    def make_label(self, text, y=100):
        return {
            "text": text,
            "confidence": 0.99,
            "page": 1,
            "bounding_box": [40, y, 150, y + 15]
        }

    def make_row(self, label, value, unit=None, y=100, page=1,
                 label_confidence=0.99, value_confidence=0.99):
        lines = [
            {
                "text": label,
                "confidence": label_confidence,
                "page": page,
                "bounding_box": [40, y, 150, y + 15],
            },
            {
                "text": value,
                "confidence": value_confidence,
                "page": page,
                "bounding_box": [255, y, 300, y + 15],
            },
        ]

        if unit is not None:
            lines.append({
                "text": unit,
                "confidence": 0.99,
                "page": page,
                "bounding_box": [540, y, 580, y + 15],
            })

        return lines

    def full_report(self, labels=None, page=1):
        labels = labels or [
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

        lines = []
        y = 220

        for label, value, unit in labels:
            lines.extend(
                self.make_row(label, value, unit, y=y, page=page)
            )
            y += 20

        return lines

    # ------------------------------------------------------------------
    # Original tests (kept unchanged in behaviour)
    # ------------------------------------------------------------------

    def test_haemoglobin_extraction(self):
        result = parse_cbc({
            "extracted_lines": [
                self.make_label("Haemoglobin", 100),
                self.make_line("15.0", y=100)
            ]
        })

        self.assertEqual(
            result["parameters"]["haemoglobin"]["value"],
            15.0
        )

    def test_platelet_extraction(self):
        result = parse_cbc({
            "extracted_lines": [
                self.make_label("Platelet Count", 100),
                self.make_line("300000", y=100)
            ]
        })

        self.assertEqual(
            result["parameters"]["platelet_count"]["value"],
            300000.0
        )

    def test_tlc_extraction(self):
        result = parse_cbc({
            "extracted_lines": [
                self.make_label("Total Leucocyte Count", 100),
                self.make_line("5000", y=100)
            ]
        })

        self.assertEqual(
            result["parameters"]["tlc"]["value"],
            5000.0
        )

    def test_reference_range_not_used(self):
        result = parse_cbc({
            "extracted_lines": [
                self.make_label("Platelet Count", 100),
                self.make_line("150000 - 410000", y=100)
            ]
        })

        self.assertNotIn(
            "platelet_count",
            result["parameters"]
        )

    def test_missing_value(self):
        result = parse_cbc({
            "extracted_lines": [
                self.make_label("Haemoglobin", 100)
            ]
        })

        self.assertNotIn(
            "haemoglobin",
            result["parameters"]
        )

        self.assertTrue(
            any(
                issue["type"] == "missing_value"
                for issue in result["issues"]
            )
        )

    def test_section_heading_ignored(self):
        result = parse_cbc({
            "extracted_lines": [
                self.make_label("RBC Indices", 100)
            ]
        })

        self.assertNotIn("rbc", result["parameters"])

    def test_wrong_row_not_matched(self):
        result = parse_cbc({
            "extracted_lines": [
                self.make_label("Platelet Count", 100),
                self.make_line("40", y=150)
            ]
        })

        self.assertNotIn(
            "platelet_count",
            result["parameters"]
        )

    # ------------------------------------------------------------------
    # Label variations and false positives
    # ------------------------------------------------------------------

    def test_label_variations(self):
        self.assertEqual(find_label("HGB"), "haemoglobin")
        self.assertEqual(find_label("Hemoglobin"), "haemoglobin")
        self.assertEqual(find_label("WBC count"), "tlc")
        self.assertEqual(find_label("Packed Cell Volume"), "pcv")
        self.assertEqual(find_label("Hct"), "pcv")
        self.assertEqual(find_label("PLT"), "platelet_count")
        self.assertEqual(find_label("Red Cell Distribution Width"), "rdw")
        self.assertEqual(
            find_label("Mean Corpuscular Volume"), "mcv"
        )

    def test_lookalike_tests_are_not_cbc_parameters(self):
        self.assertIsNone(find_label("HbA1c"))
        self.assertIsNone(find_label("RDW-SD"))
        self.assertIsNone(find_label("Platelet Distribution Width"))
        self.assertIsNone(find_label("Differential Leucocyte Count"))
        self.assertIsNone(find_label("RBC Indices"))
        self.assertIsNone(find_label("Platelets Indices"))

    def test_noise_stripping_removes_ranges_dates_and_times(self):
        self.assertEqual(_strip_noise("4.5 - 5.5").strip(), "")
        self.assertEqual(
            _strip_noise("24/06/2023 08:49 PM").strip(), ""
        )
        self.assertEqual(extract_numbers("4.5"), [4.5])

    # ------------------------------------------------------------------
    # Layout handling and association
    # ------------------------------------------------------------------

    def test_value_and_unit_on_label_line(self):
        result = parse_cbc({
            "extracted_lines": [{
                "text": "Haemoglobin 15.0 g/dL",
                "confidence": 0.97,
                "page": 1,
                "bounding_box": [40, 100, 250, 115],
            }]
        })

        parameter = result["parameters"]["haemoglobin"]
        self.assertEqual(parameter["value"], 15.0)
        self.assertEqual(parameter["unit"], "g/dL")
        self.assertEqual(parameter["confidence"], 0.97)
        self.assertIn("Haemoglobin", parameter["source_text"])

    def test_unit_from_separate_unit_column(self):
        result = parse_cbc({
            "extracted_lines": [
                {"text": "RESULT", "confidence": 0.99, "page": 1,
                 "bounding_box": [250, 180, 290, 195]},
                {"text": "REF. RANGE", "confidence": 0.99, "page": 1,
                 "bounding_box": [390, 180, 450, 195]},
                {"text": "UNIT", "confidence": 0.99, "page": 1,
                 "bounding_box": [530, 180, 560, 195]},
                self.make_label("Haemoglobin", 220),
                {"text": "15.0", "confidence": 0.99, "page": 1,
                 "bounding_box": [255, 220, 300, 235]},
                {"text": "g/dL", "confidence": 0.99, "page": 1,
                 "bounding_box": [540, 220, 580, 235]},
            ]
        })

        parameter = result["parameters"]["haemoglobin"]
        self.assertEqual(parameter["value"], 15.0)
        self.assertEqual(parameter["unit"], "g/dL")

    def test_result_column_beats_single_number_in_reference_column(self):
        result = parse_cbc({
            "extracted_lines": [
                {"text": "RESULT", "confidence": 0.99, "page": 1,
                 "bounding_box": [250, 180, 290, 195]},
                {"text": "REF. RANGE", "confidence": 0.99, "page": 1,
                 "bounding_box": [390, 180, 450, 195]},
                {"text": "UNIT", "confidence": 0.99, "page": 1,
                 "bounding_box": [530, 180, 560, 195]},
                self.make_label("Haemoglobin", 220),
                {"text": "15.0", "confidence": 0.99, "page": 1,
                 "bounding_box": [255, 220, 300, 235]},
                {"text": "13", "confidence": 0.99, "page": 1,
                 "bounding_box": [400, 220, 420, 235]},
                {"text": "g/dL", "confidence": 0.99, "page": 1,
                 "bounding_box": [540, 220, 580, 235]},
            ]
        })

        self.assertEqual(
            result["parameters"]["haemoglobin"]["value"], 15.0
        )

    def test_reference_range_only_is_not_assigned(self):
        result = parse_cbc({
            "extracted_lines": [
                {"text": "REF. RANGE", "confidence": 0.99, "page": 1,
                 "bounding_box": [390, 180, 450, 195]},
                self.make_label("Haemoglobin", 220),
                {"text": "13", "confidence": 0.99, "page": 1,
                 "bounding_box": [400, 220, 420, 235]},
            ]
        })

        self.assertNotIn("haemoglobin", result["parameters"])

    def test_date_and_time_are_not_values(self):
        result = parse_cbc({
            "extracted_lines": [
                self.make_label("Haemoglobin", 220),
                {"text": "24/06/2023 08:49 PM", "confidence": 0.99,
                 "page": 1, "bounding_box": [255, 220, 400, 235]},
            ]
        })

        self.assertNotIn("haemoglobin", result["parameters"])

    def test_heading_does_not_produce_issue(self):
        result = parse_cbc({
            "extracted_lines": [
                self.make_label("RBC Indices", 100),
                self.make_line("5", y=100),
            ]
        })

        self.assertNotIn("rbc", result["parameters"])
        self.assertFalse(
            any(
                issue.get("source_text") == "RBC Indices"
                for issue in result["issues"]
            )
        )

    def test_rdw_sd_is_ignored_in_favour_of_rdw_cv(self):
        result = parse_cbc({
            "extracted_lines": [
                *self.make_row("RDW-CV", "12", "%", y=100),
                *self.make_row("RDW-SD", "40", "%", y=120),
            ]
        })

        self.assertEqual(result["parameters"]["rdw"]["value"], 12.0)

    def test_hba1c_is_not_haemoglobin(self):
        result = parse_cbc({
            "extracted_lines": [{
                "text": "HbA1c 5.6",
                "confidence": 0.99,
                "page": 1,
                "bounding_box": [40, 100, 250, 115],
            }]
        })

        self.assertNotIn("haemoglobin", result["parameters"])

    def test_scaled_layout_uses_page_relative_gap(self):
        # 2x PDF rasterisation: narrow label, far-right value/unit.
        result = parse_cbc({
            "extracted_lines": [
                {"text": "Haemoglobin", "confidence": 0.99, "page": 1,
                 "bounding_box": [50, 447, 188, 477]},
                {"text": "15", "confidence": 0.99, "page": 1,
                 "bounding_box": [498, 446, 535, 477]},
                {"text": "g/dL", "confidence": 0.99, "page": 1,
                 "bounding_box": [1055, 444, 1113, 479]},
            ]
        })

        parameter = result["parameters"]["haemoglobin"]
        self.assertEqual(parameter["value"], 15.0)
        self.assertEqual(parameter["unit"], "g/dL")

    def test_same_report_repeated_on_two_pages_is_merged(self):
        result = parse_cbc({
            "extracted_lines": (
                self.full_report(page=1) + self.full_report(page=2)
            )
        })

        self.assertEqual(
            set(result["parameters"]),
            {
                "haemoglobin", "rbc", "pcv", "mcv", "mch",
                "mchc", "rdw", "tlc", "platelet_count",
            },
        )
        self.assertEqual(
            result["parameters"]["haemoglobin"]["value"], 15.0
        )
        self.assertIn(
            "duplicate_label",
            result["parameters"]["haemoglobin"]["flags"],
        )

    def test_equally_close_values_are_ambiguous(self):
        result = parse_cbc({
            "extracted_lines": [
                self.make_label("Haemoglobin", 100),
                {"text": "15", "confidence": 0.99, "page": 1,
                 "bounding_box": [255, 100, 275, 115]},
                {"text": "9", "confidence": 0.99, "page": 1,
                 "bounding_box": [258, 100, 268, 115]},
            ]
        })

        self.assertNotIn("haemoglobin", result["parameters"])
        self.assertTrue(
            any(
                issue["type"] == "ambiguous_value"
                for issue in result["issues"]
            )
        )

    def test_multiple_numbers_on_label_line_are_ambiguous(self):
        result = parse_cbc({
            "extracted_lines": [{
                "text": "Haemoglobin 15.0 16.0",
                "confidence": 0.99,
                "page": 1,
                "bounding_box": [40, 100, 300, 115],
            }]
        })

        self.assertNotIn("haemoglobin", result["parameters"])
        self.assertTrue(
            any(
                issue["type"] == "ambiguous_value"
                for issue in result["issues"]
            )
        )

    def test_label_with_range_only_has_missing_value(self):
        result = parse_cbc({
            "extracted_lines": [{
                "text": "Haemoglobin 13-17",
                "confidence": 0.99,
                "page": 1,
                "bounding_box": [40, 100, 300, 115],
            }]
        })

        self.assertNotIn("haemoglobin", result["parameters"])
        self.assertTrue(
            any(
                issue["type"] == "missing_value"
                for issue in result["issues"]
            )
        )

    # ------------------------------------------------------------------
    # Units, confidence and duplicates
    # ------------------------------------------------------------------

    def test_unexpected_unit_is_flagged_but_preserved(self):
        result = parse_cbc({
            "extracted_lines": self.make_row(
                "Haemoglobin", "15.0", "mmol/L", y=100
            )
        })

        parameter = result["parameters"]["haemoglobin"]
        self.assertEqual(parameter["unit"], "mmol/L")
        self.assertIn("unexpected_unit", parameter["flags"])
        self.assertTrue(result["review_required"])

    def test_missing_unit_is_flagged(self):
        result = parse_cbc({
            "extracted_lines": self.make_row(
                "Haemoglobin", "15.0", None, y=100
            )
        })

        parameter = result["parameters"]["haemoglobin"]
        self.assertIsNone(parameter["unit"])
        self.assertIn("unit_missing", parameter["flags"])
        self.assertTrue(
            any(
                warning["code"] == "unit_not_found"
                for warning in result["warnings"]
            )
        )

    def test_low_confidence_is_flagged(self):
        result = parse_cbc({
            "extracted_lines": self.make_row(
                "Haemoglobin", "15.0", "g/dL", y=100,
                value_confidence=0.30,
            )
        })

        parameter = result["parameters"]["haemoglobin"]
        self.assertEqual(parameter["confidence"], 0.30)
        self.assertIn("low_confidence", parameter["flags"])
        self.assertTrue(result["review_required"])
        self.assertTrue(
            any(
                warning["code"] == "low_confidence"
                for warning in result["warnings"]
            )
        )

    def test_missing_confidence_is_not_invented(self):
        result = parse_cbc({
            "extracted_lines": [
                {"text": "Haemoglobin", "confidence": None,
                 "page": 1, "bounding_box": [40, 100, 150, 115]},
                {"text": "15.0", "confidence": None,
                 "page": 1, "bounding_box": [255, 100, 300, 115]},
                {"text": "g/dL", "confidence": None,
                 "page": 1, "bounding_box": [540, 100, 580, 115]},
            ]
        })

        parameter = result["parameters"]["haemoglobin"]
        self.assertIsNone(parameter["confidence"])
        self.assertIn("confidence_missing", parameter["flags"])

    def test_duplicate_identical_values_are_merged(self):
        result = parse_cbc({
            "extracted_lines": [
                *self.make_row("Haemoglobin", "15.0", "g/dL", y=100),
                *self.make_row("Haemoglobin", "15.0", "g/dL", y=120),
            ]
        })

        parameter = result["parameters"]["haemoglobin"]
        self.assertEqual(parameter["value"], 15.0)
        self.assertIn("duplicate_label", parameter["flags"])

    def test_duplicate_conflicting_values_are_ambiguous(self):
        result = parse_cbc({
            "extracted_lines": [
                *self.make_row("Haemoglobin", "15.0", "g/dL", y=100),
                *self.make_row("Haemoglobin", "9.0", "g/dL", y=120),
            ]
        })

        parameter = result["parameters"]["haemoglobin"]
        self.assertEqual(parameter["status"], "ambiguous")
        self.assertEqual(len(parameter["candidates"]), 2)
        self.assertTrue(
            any(
                warning["code"] == "multiple_readings"
                for warning in result["warnings"]
            )
        )

    def test_negative_value_is_flagged(self):
        result = parse_cbc({
            "extracted_lines": self.make_row(
                "Haemoglobin", "-5", "g/dL", y=100
            )
        })

        parameter = result["parameters"]["haemoglobin"]
        self.assertEqual(parameter["value"], -5.0)
        self.assertIn("suspicious_value", parameter["flags"])

    # ------------------------------------------------------------------
    # Pages, missing parameters and status
    # ------------------------------------------------------------------

    def test_scientific_unit_in_label_line(self):
        result = parse_cbc({
            "extracted_lines": [{
                "text": "Total Leucocyte Count (x10^3/uL) 5.0",
                "confidence": 0.99,
                "page": 1,
                "bounding_box": [40, 100, 400, 115],
            }]
        })

        parameter = result["parameters"]["tlc"]
        self.assertEqual(parameter["value"], 5.0)
        self.assertEqual(parameter["unit"], "x10^3/uL")

    def test_scientific_unit_on_value_line(self):
        result = parse_cbc({
            "extracted_lines": [
                self.make_label("Total Leucocyte Count", 100),
                {"text": "5.0 x10^3/uL", "confidence": 0.99, "page": 1,
                 "bounding_box": [255, 100, 340, 115]},
            ]
        })

        parameter = result["parameters"]["tlc"]
        self.assertEqual(parameter["value"], 5.0)
        self.assertEqual(parameter["unit"], "x10^3/uL")

    def test_unit_only_cell_is_not_treated_as_a_value(self):
        result = parse_cbc({
            "extracted_lines": [
                self.make_label("Total Leucocyte Count", 100),
                {"text": "x10^3/uL", "confidence": 0.99, "page": 1,
                 "bounding_box": [255, 100, 320, 115]},
                {"text": "5.0", "confidence": 0.99, "page": 1,
                 "bounding_box": [360, 100, 390, 115]},
            ]
        })

        self.assertEqual(result["parameters"]["tlc"]["value"], 5.0)

    def test_attached_high_low_flags_are_ignored(self):
        for raw, expected in (("15H", 15.0), ("9.5L", 9.5)):
            with self.subTest(raw=raw):
                result = parse_cbc({
                    "extracted_lines": self.make_row(
                        "Haemoglobin", raw, "g/dL", y=100
                    )
                })

                self.assertEqual(
                    result["parameters"]["haemoglobin"]["value"],
                    expected,
                )

    def test_wide_page_right_aligned_result_column(self):
        result = parse_cbc({
            "extracted_lines": [
                {"text": "RESULT", "confidence": 0.99, "page": 1,
                 "bounding_box": [880, 180, 960, 195]},
                {"text": "UNIT", "confidence": 0.99, "page": 1,
                 "bounding_box": [1080, 180, 1140, 195]},
                {"text": "Haemoglobin", "confidence": 0.99, "page": 1,
                 "bounding_box": [40, 220, 150, 235]},
                {"text": "15.0", "confidence": 0.99, "page": 1,
                 "bounding_box": [900, 220, 950, 235]},
                {"text": "g/dL", "confidence": 0.99, "page": 1,
                 "bounding_box": [1090, 220, 1140, 235]},
            ]
        })

        parameter = result["parameters"]["haemoglobin"]
        self.assertEqual(parameter["value"], 15.0)
        self.assertEqual(parameter["unit"], "g/dL")

    def test_page_number_is_preserved(self):
        result = parse_cbc({
            "extracted_lines": self.make_row(
                "Haemoglobin", "15.0", "g/dL", y=100, page=2
            )
        })

        self.assertEqual(
            result["parameters"]["haemoglobin"]["page"], 2
        )

    def test_label_and_value_on_different_pages_are_not_matched(self):
        label = self.make_label("Haemoglobin", 100)
        value = self.make_line("15.0", y=100)
        value["page"] = 2
        unit = {
            "text": "g/dL", "confidence": 0.99, "page": 2,
            "bounding_box": [540, 100, 580, 115],
        }

        result = parse_cbc({
            "extracted_lines": [label, value, unit]
        })

        self.assertNotIn("haemoglobin", result["parameters"])

    def test_missing_parameters_are_listed(self):
        result = parse_cbc({
            "extracted_lines": self.make_row(
                "Haemoglobin", "15.0", "g/dL", y=100
            )
        })

        self.assertIn("haemoglobin", result["parameters"])
        self.assertEqual(len(result["missing_parameters"]), 8)
        self.assertNotIn(
            "haemoglobin", result["missing_parameters"]
        )
        self.assertTrue(result["review_required"])

    def test_complete_report_is_success(self):
        result = parse_cbc({
            "extracted_lines": self.full_report()
        })

        self.assertEqual(result["status"], "success")
        self.assertFalse(result["review_required"])
        self.assertEqual(result["missing_parameters"], [])
        self.assertEqual(
            set(result["parameters"]),
            {
                "haemoglobin", "rbc", "pcv", "mcv", "mch",
                "mchc", "rdw", "tlc", "platelet_count",
            },
        )
        self.assertTrue(all(
            parameter["unit"]
            for parameter in result["parameters"].values()
        ))

    def test_abbreviations_produce_the_same_parameters(self):
        result = parse_cbc({
            "extracted_lines": self.full_report([
                ("HGB", "15.0", "g/dL"),
                ("WBC", "5000", "/cumm"),
                ("RBC", "5.0", "million/cumm"),
                ("MCV", "80.0", "fL"),
                ("MCH", "30.0", "pg"),
                ("MCHC", "37.5", "g/dL"),
                ("Hct", "40.0", "%"),
                ("RDW-CV", "12.0", "%"),
                ("PLT", "300000", "/cumm"),
            ])
        })

        self.assertEqual(
            set(result["parameters"]),
            {
                "haemoglobin", "rbc", "pcv", "mcv", "mch",
                "mchc", "rdw", "tlc", "platelet_count",
            },
        )
        self.assertEqual(result["status"], "success")

    def test_empty_document_fails_without_inventing_values(self):
        result = parse_cbc({"extracted_lines": []})

        self.assertEqual(result["status"], "failed")
        self.assertEqual(result["parameters"], {})
        self.assertEqual(len(result["missing_parameters"]), 9)
        self.assertTrue(result["review_required"])
        self.assertTrue(
            any(
                warning["code"] == "no_text_extracted"
                for warning in result["warnings"]
            )
        )

    def test_output_contract_keys(self):
        result = parse_cbc({
            "extracted_lines": self.make_row(
                "Haemoglobin", "15.0", "g/dL", y=100
            )
        })

        for key in (
            "status", "parameters", "missing_parameters",
            "review_required", "warnings", "issues", "source",
            "message",
        ):
            self.assertIn(key, result)

        self.assertIn("value", result["parameters"]["haemoglobin"])
        self.assertIn("unit", result["parameters"]["haemoglobin"])
        self.assertIn(
            "confidence", result["parameters"]["haemoglobin"]
        )
        self.assertIn(
            "label_confidence", result["parameters"]["haemoglobin"]
        )
        self.assertIn(
            "value_confidence", result["parameters"]["haemoglobin"]
        )


if __name__ == "__main__":
    unittest.main(verbosity=2)
