"""Unit tests for pure emission calculation and SHA-256 hashing helpers."""

from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from lib.calculator import calculate_emissions
from lib.hash import sha256_bytes


def test_calculate_emissions_heavy_truck():
    result = calculate_emissions(12.5, 400, 0.08)
    assert result['co2e'] == 400.0
    assert result['uncertainty'] == 12.0


def test_calculate_emissions_rounding():
    result = calculate_emissions(1.234, 55.5, 0.016)
    # 1.234 * 55.5 * 0.016 = 1.095792 -> 1.10
    assert result['co2e'] == 1.10
    assert result['uncertainty'] == 12.0


def test_sha256_bytes():
    digest = sha256_bytes(b'carbontrack')
    assert len(digest) == 64
    assert digest == sha256_bytes(b'carbontrack')
