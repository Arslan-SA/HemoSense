
import pandas as pd
from pathlib import Path

INPUT = Path("data/raw/cbc.csv")
OUTPUT = Path("data/processed/cbc_clean.csv")

df = pd.read_csv(INPUT)
df.columns = df.columns.str.strip()

print("Original shape:", df.shape)

# Remove completely empty rows
df = df.dropna(how="all").copy()

# Remove the descriptive row embedded in the data
df = df[
    df["S. No."].notna()
].copy()

# Convert measurements and demographic fields to numeric
numeric_columns = [
    "S. No.", "Age", "Sex", "RBC", "PCV",
    "MCV", "MCH", "MCHC", "RDW",
    "TLC", "PLT /mm3", "HGB"
]

for col in numeric_columns:
    df[col] = pd.to_numeric(df[col], errors="coerce")

# Remove rows without essential CBC measurements
required = ["Age", "Sex", "HGB", "MCV"]

print("\nMissing values before validation:")
print(df.isnull().sum())

# Identify duplicates without using serial number
clinical_columns = [
    "Age", "Sex", "RBC", "PCV", "MCV",
    "MCH", "MCHC", "RDW", "TLC",
    "PLT /mm3", "HGB"
]

duplicates = df[
    df.duplicated(subset=clinical_columns, keep=False)
].sort_values("Age")

print("\nPotential duplicate clinical records:")
print(duplicates.to_string(index=False))

print("\nPotential duplicate count:",
      df.duplicated(subset=clinical_columns).sum())

# Keep records for now; do not silently remove duplicates
OUTPUT.parent.mkdir(parents=True, exist_ok=True)
df.to_csv(OUTPUT, index=False)

print("\n========== CLEANING SUMMARY ==========")
print("Cleaned shape:", df.shape)
print("Remaining missing values:")
print(df.isnull().sum())
print("\nSaved to:", OUTPUT)

