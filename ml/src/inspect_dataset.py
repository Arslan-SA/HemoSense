from pathlib import Path
import pandas as pd

data_dir = Path("data/raw")

files = [
    f for f in data_dir.iterdir()
    if f.suffix.lower() in [".csv", ".xlsx", ".xls"]
]

if not files:
    raise FileNotFoundError("No dataset found in data/raw")

for file in files:
    print("\n" + "=" * 60)
    print("DATASET:", file.name)

    if file.suffix.lower() == ".csv":
        df = pd.read_csv(file)
    else:
        df = pd.read_excel(file)

    print("\nSHAPE:", df.shape)
    print("\nCOLUMNS:")
    print(df.columns.tolist())

    print("\nDATA TYPES:")
    print(df.dtypes)

    print("\nMISSING VALUES:")
    print(df.isnull().sum())

    print("\nDUPLICATES:", df.duplicated().sum())

    print("\nFIRST 10 ROWS:")
    print(df.head(10).to_string())

    print("\nSTATISTICAL SUMMARY:")
    print(df.describe(include="all").T)
