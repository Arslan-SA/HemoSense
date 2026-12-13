
from extractor import extract_text

result = extract_text("samples/sample.png")
lines = result["extracted_lines"]

for i, line in enumerate(lines):
    text = line["text"].lower()

    if any(word in text for word in ["platelet", "300000", "40", "pct"]):
        print(f"\n--- Line {i} ---")

        # Print nearby lines to understand the report layout.
        for j in range(max(0, i - 2), min(len(lines), i + 3)):
            item = lines[j]
            print({
                "index": j,
                "text": item["text"],
                "bbox": item.get("bounding_box"),
                "confidence": item.get("confidence")
            })

