"""Dataset inspection and SHA-256 fingerprinting utility for Milestone 1."""

from __future__ import annotations

import argparse
import hashlib
import json
from pathlib import Path
from typing import Any
import pandas as pd


def compute_sha256(file_path: Path, chunk_size: int = 65536) -> str:
    """Compute SHA-256 checksum of a file for reproducibility."""
    hasher = hashlib.sha256()
    with file_path.open("rb") as f:
        for chunk in iter(lambda: f.read(chunk_size), b""):
            hasher.update(chunk)
    return hasher.hexdigest()


def inspect_dataset(
    file_path: Path,
    dataset_name: str,
    target_column: str | None = "SeriousDlqin2yrs",
) -> dict[str, Any]:
    """Inspect a CSV/Excel dataset and return a structured initial quality summary."""
    if not file_path.exists():
        raise FileNotFoundError(f"Dataset file not found: {file_path}")

    suffix = file_path.suffix.lower()
    if suffix == ".csv":
        df = pd.read_csv(file_path)
    elif suffix in {".xlsx", ".xls"}:
        df = pd.read_excel(file_path)
    else:
        raise ValueError(f"Unsupported file format: {suffix}")

    missing_counts = {col: int(cnt) for col, cnt in df.isna().sum().items()}
    missing_pct = {
        col: round(float(cnt / len(df) * 100), 2) if len(df) > 0 else 0.0
        for col, cnt in df.isna().sum().items()
    }

    target_dist: dict[str, Any] | None = None
    if target_column and target_column in df.columns:
        vc = df[target_column].value_counts(dropna=False)
        target_dist = {
            "column": target_column,
            "counts": {str(k): int(v) for k, v in vc.items()},
            "percentages": {
                str(k): round(float(v / len(df) * 100), 2) if len(df) > 0 else 0.0
                for k, v in vc.items()
            },
        }

    report: dict[str, Any] = {
        "dataset_name": dataset_name,
        "file_path": str(file_path),
        "file_size_bytes": file_path.stat().st_size,
        "sha256": compute_sha256(file_path),
        "row_count": int(len(df)),
        "column_count": int(len(df.columns)),
        "columns": list(df.columns),
        "dtypes": {col: str(dtype) for col, dtype in df.dtypes.items()},
        "duplicate_rows": int(df.duplicated().sum()),
        "missing_counts": missing_counts,
        "missing_percentages": missing_pct,
        "target_distribution": target_dist,
    }
    return report


def main() -> None:
    parser = argparse.ArgumentParser(description="Inspect dataset and generate initial quality JSON report.")
    parser.add_argument("--input", type=Path, required=True, help="Path to CSV or Excel dataset.")
    parser.add_argument("--name", type=str, required=True, help="Logical dataset name.")
    parser.add_argument("--target", type=str, default="SeriousDlqin2yrs", help="Target column name.")
    parser.add_argument(
        "--report-out",
        type=Path,
        default=None,
        help="Optional path to save JSON report.",
    )
    args = parser.parse_args()

    report = inspect_dataset(args.input, dataset_name=args.name, target_column=args.target)
    formatted = json.dumps(report, indent=2)
    if args.report_out:
        args.report_out.parent.mkdir(parents=True, exist_ok=True)
        args.report_out.write_text(formatted, encoding="utf-8")
        print(f"Wrote quality report to {args.report_out}")
    print(formatted)


if __name__ == "__main__":
    main()
