"""Milestone 1 tests for dataset fingerprinting and initial quality inspection."""

from pathlib import Path
import pytest

from ml.data.dataset_inspector import compute_sha256, inspect_dataset
from tests.conftest import make_test_dataframe


def test_inspect_dataset_returns_fingerprint_and_stats(tmp_path: Path) -> None:
    csv_path = tmp_path / "sample.csv"
    make_test_dataframe(n_samples=40, seed=7).to_csv(csv_path, index=False)

    report = inspect_dataset(csv_path, dataset_name="unit_test")
    assert report["row_count"] == 40
    assert report["column_count"] == 12
    assert len(report["sha256"]) == 64
    assert report["sha256"] == compute_sha256(csv_path)
    assert report["target_distribution"]["column"] == "SeriousDlqin2yrs"


def test_inspect_dataset_missing_file_raises(tmp_path: Path) -> None:
    with pytest.raises(FileNotFoundError):
        inspect_dataset(tmp_path / "does_not_exist.csv", dataset_name="missing")
