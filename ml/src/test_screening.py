
from screening import screen_haemoglobin

test_cases = [
    (10, 12.0, None),
    (14, 11.5, None),
    (25, 13.5, "male"),
    (25, 11.5, "female"),
    (25, 9.0, "male"),
    (75, 10.0, "male"),
    (30, 12.0, None),
]

for age, hgb, sex in test_cases:
    result = screen_haemoglobin(age, hgb, sex)
    print(
        f"Age={age}, HGB={hgb}, Sex={sex} => "
        f"{result}"
    )

