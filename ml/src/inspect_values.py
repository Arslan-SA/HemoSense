
import pandas as pd

df = pd.read_csv("data/raw/cbc.csv")

# Clean column names
df.columns = df.columns.str.strip()

print("\n========== DATASET OVERVIEW ==========")
print("Shape:", df.shape)

# Check completely empty rows
print("\n========== EMPTY ROWS ==========")
print(df[df.isnull().all(axis=1)])

# Check sex encoding
print("\n========== SEX VALUES ==========")
print(df["Sex"].value_counts(dropna=False))

# Inspect each CBC parameter
columns = [
    "RBC", "PCV", "MCV", "MCH",
    "MCHC", "RDW", "TLC", "PLT /mm3", "HGB"
]

for col in columns:
    print(f"\n========== {col} ==========")

    values = df[col].dropna().astype(str).str.strip()

    print("Sample values:")
    print(values.head(10).tolist())

    print("Unique values (first 15):")
    print(values.unique()[:15].tolist())

    # Test numeric conversion without modifying original data
    numeric = pd.to_numeric(values, errors="coerce")

    print("Successfully numeric:", numeric.notna().sum())
    print("Failed conversions:", numeric.isna().sum())

    if numeric.isna().any():
        print("Examples of failed values:")
        print(values[numeric.isna()].head(10).tolist())

print("\n========== DUPLICATE ANALYSIS ==========")
print("Duplicate rows:", df.duplicated().sum())

print("\n========== SAMPLE RECORDS ==========")
print(df.head(15).to_string(index=False))

