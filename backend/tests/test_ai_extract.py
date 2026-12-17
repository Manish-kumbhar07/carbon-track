"""Unit tests for multimodal receipt normalization, provider routing, and fallback."""

from pathlib import Path
import sys
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from lib.ai_extract import extract_receipt


def test_digital_pdf_path_with_mocked_gemini(monkeypatch):
    monkeypatch.setenv('AI_PROVIDER', 'gemini')
    monkeypatch.setenv('GEMINI_API_KEY', 'fake-gemini-key')
    monkeypatch.delenv('OPENAI_API_KEY', raising=False)

    long_text = 'FREIGHT INVOICE ' + ('Carrier Route 120 km 4.5 tons ' * 5)
    mock_payload = {
        'supplierName': 'Carrier Alpha',
        'weightTons': 4.5,
        'date': '2026-12-10',
        'cost': 14500.0,
    }

    with patch('lib.ai_extract._extract_pdf_text', return_value=long_text), patch(
        'lib.ai_extract._call_gemini', return_value=mock_payload
    ) as mock_gem:
        res = extract_receipt(b'%PDF-1.4 dummy', 'application/pdf', 'invoice.pdf')

    assert res['provider'] == 'gemini'
    assert res['extractionStatus'] == 'OK'
    assert res['sourceType'] == 'digital_pdf'
    assert res['extracted']['supplierName'] == 'Carrier Alpha'
    assert res['extracted']['weightTons'] == 4.5
    mock_gem.assert_called_once()


def test_scanned_pdf_renders_image_and_calls_gemini_vision(monkeypatch):
    monkeypatch.setenv('AI_PROVIDER', 'auto')
    monkeypatch.setenv('GEMINI_API_KEY', 'fake-gemini-key')

    mock_payload = {
        'supplierName': 'Scanned Carrier',
        'weightTons': 8.0,
        'date': '2026-12-11',
        'cost': 22000.0,
    }

    with patch('lib.ai_extract._extract_pdf_text', return_value=''), patch(
        'lib.ai_extract._render_pdf_pages_to_png', return_value=[b'\x89PNG\r\n\x1a\n']
    ) as mock_render, patch('lib.ai_extract._call_gemini', return_value=mock_payload):
        res = extract_receipt(b'%PDF-1.4 scanned', 'application/pdf', 'scan.pdf')

    assert res['provider'] == 'gemini'
    assert res['extractionStatus'] == 'OK'
    assert res['sourceType'] == 'scanned_pdf'
    mock_render.assert_called_once()


def test_image_multimodal_path_with_mocked_openai(monkeypatch):
    monkeypatch.setenv('AI_PROVIDER', 'openai')
    monkeypatch.delenv('GEMINI_API_KEY', raising=False)
    monkeypatch.setenv('OPENAI_API_KEY', 'sk-fake-openai')

    mock_payload = {
        'supplierName': 'Image Freight',
        'weightTons': 3.2,
        'date': '2026-12-12',
        'cost': 9800.0,
    }

    with patch('lib.ai_extract._call_openai', return_value=mock_payload) as mock_oai:
        res = extract_receipt(b'\x89PNG\r\n\x1a\nfake', 'image/png', 'receipt.png')

    assert res['provider'] == 'openai'
    assert res['extractionStatus'] == 'OK'
    assert res['sourceType'] == 'image'
    mock_oai.assert_called_once()


def test_missing_keys_returns_deterministic_fallback(monkeypatch):
    monkeypatch.setenv('AI_PROVIDER', 'auto')
    monkeypatch.delenv('GEMINI_API_KEY', raising=False)
    monkeypatch.delenv('OPENAI_API_KEY', raising=False)

    with patch('lib.ai_extract._call_tesseract', return_value=None):
        res = extract_receipt(b'Freight bill 6.5 tons 2026-12-15', 'text/plain', 'bill.txt')

    assert res['provider'] == 'fallback'
    assert res['extractionStatus'] == 'FALLBACK'
    assert res['sourceType'] == 'digital_pdf'
    assert set(res['extracted'].keys()) == {'supplierName', 'weightTons', 'date', 'cost'}
    assert res['extracted']['weightTons'] == 6.5
    assert res['extracted']['date'] == '2026-12-15'
