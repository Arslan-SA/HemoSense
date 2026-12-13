
import pandas as pd
import matplotlib.pyplot as plt
from pathlib import Path

df = pd.read_csv("data/processed/cbc_clean.csv")

print("\n========== AGE ANALYSIS ==========")
print(df["Age"].describe())
print("Patients below 15:", (df["Age"] < 15).sum())
print("Patients below 16:", (df["Age"] < 16).sum())

print("\n========== SEX ENCODING ==========")
print(df["Sex"].value_counts(dropna=False))

print("\n========== HAEMOGLOBIN ANALYSIS ==========")
print(df["HGB"].describe())

print("\n========== HAEMOGLOBIN BY SEX CODE ==========")
print(df.groupby("Sex")["HGB"].describe())

print("\n========== CBC CORRELATIONS ==========")
numeric = df.select_dtypes(include="number").drop(
    columns=["S. No."], errors="ignore"
)
print(numeric.corr().round(2))

# Create output directory
Path("reports").mkdir(exist_ok=True)

# Haemoglobin distribution
plt.figure(figsize=(9, 5))
plt.hist(df["HGB"], bins=20, edgecolor="black")
plt.title("Haemoglobin Distribution")
plt.xlabel("Haemoglobin (g/dL)")
plt.ylabel("Number of Patients")
plt.tight_layout()
plt.savefig("reports/haemoglobin_distribution.png")
plt.close()

# Age distribution
plt.figure(figsize=(9, 5))
plt.hist(df["Age"], bins=20, edgecolor="black")
plt.title("Patient Age Distribution")
plt.xlabel("Age")
plt.ylabel("Number of Patients")
plt.tight_layout()
plt.savefig("reports/age_distribution.png")
plt.close()

# Correlation heatmap
import seaborn as sns

plt.figure(figsize=(11, 8))
sns.heatmap(
    numeric.corr(),
    annot=True,
    cmap="coolwarm",
    fmt=".2f"
)
plt.title("CBC Parameter Correlation")
plt.tight_layout()
plt.savefig("reports/cbc_correlation.png")
plt.close()

print("\nEDA completed.")
print("Charts saved in ml/reports/")

