
import pandas as pd

df = pd.read_csv("data/processed/cbc_clean.csv")

print("========== SCREENING ELIGIBILITY AUDIT ==========")

# Age group counts
df["age_group"] = pd.cut(
    df["Age"],
    bins=[0, 11, 14, 65, 120],
    labels=["5-11", "12-14", "15-65", "Above 65"]
)

print("\nAge groups:")
print(df["age_group"].value_counts().sort_index())

# Age groups where WHO thresholds are identical for both sexes
# This is a preliminary classification only.
def age_only_threshold(row):
    age = row["Age"]
    hgb = row["HGB"]

    if 5 <= age <= 11:
        return "Below threshold" if hgb < 11.5 else "Not below threshold"

    if 12 <= age <= 14:
        return "Below threshold" if hgb < 12.0 else "Not below threshold"

    return "Requires verified sex / clinical context"

df["screening_status"] = df.apply(age_only_threshold, axis=1)

print("\nScreening status:")
print(df["screening_status"].value_counts())

print("\nAdult records requiring sex verification:")
print(
    df[df["Age"].between(15, 65)][
        ["Age", "Sex", "HGB"]
    ].head(20).to_string(index=False)
)

print("\nRecords outside supported age bands:")
print(
    df[df["Age"] > 65][["Age", "Sex", "HGB"]].head(20)
)

print("\nAudit completed.")

