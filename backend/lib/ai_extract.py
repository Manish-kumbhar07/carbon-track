"""Multimodal OCR & structured freight receipt extraction (Gemini -> OpenAI -> Tesseract -> Fallback).

AI/OCR strictly extracts fields only. Deterministic CO2e calculation lives exclusively in lib/calculator.py.
"""

import base64
from datetime import date
from io import BytesIO
import json
import os
import re

from pydantic import BaseModel, Field


class ExtractedReceipt(BaseModel):
    supplierName: str = Field(default='Carrier Pending Verification', min_length=1)
    weightTons: float = Field(default=1.0, gt=0)
    date: str = Field(default_factory=lambda: date.today().isoformat())
    cost: float = Field(default=0.0, ge=0)


_EXTRACTION_PROMPT = (
    'Extract freight receipt fields as strict JSON with keys: '
    'supplierName (string), weightTons (number > 0), '
    'date (YYYY-MM-DD string), cost (number >= 0). '
    'Do not calculate carbon emissions.'
)


def _extract_pdf_text(file_buffer: bytes) -> str:
    try:
        from pypdf import PdfReader

        reader = PdfReader(BytesIO(file_buffer))
        parts = [page.extract_text() or '' for page in reader.pages[:4]]
        return '\n'.join(parts).strip()
    except Exception:
        return ''


def _render_pdf_pages_to_png(file_buffer: bytes, max_pages: int = 2) -> list[bytes]:
    try:
        import fitz  # PyMuPDF

        doc = fitz.open(stream=file_buffer, filetype='pdf')
        images: list[bytes] = []
        for idx in range(min(len(doc), max_pages)):
            pix = doc[idx].get_pixmap(dpi=150)
            images.append(pix.tobytes('png'))
        doc.close()
        return images
    except Exception:
        return []


def _normalize_input(
    file_buffer: bytes,
    mime_type: str,
    filename: str,
) -> tuple[str, str, list[bytes]]:
    """Return (sourceType, extracted_text, image_bytes_list)."""
    lower_mime = (mime_type or '').lower()
    lower_name = (filename or '').lower()

    is_pdf = 'pdf' in lower_mime or lower_name.endswith('.pdf')
    is_image = lower_mime.startswith('image/') or lower_name.endswith(
        ('.png', '.jpg', '.jpeg', '.webp')
    )

    if is_pdf:
        text = _extract_pdf_text(file_buffer)
        if len(text) > 80:
            return 'digital_pdf', text, []
        rendered = _render_pdf_pages_to_png(file_buffer, max_pages=2)
        return 'scanned_pdf', text, rendered

    if is_image:
        return 'image', '', [file_buffer]

    # Plain text / CSV / other receipts
    decoded = file_buffer[:8192].decode('utf-8', errors='ignore').strip()
    return 'digital_pdf', decoded, []


def _parse_text_heuristically(text: str) -> dict:
    """Parse weight, date, and cost hints from raw text without inventing fake brands."""
    weight_match = re.search(r'(\d+(?:\.\d+)?)\s*(?:tons?|tonnes?|mt)\b', text, re.I)
    cost_match = re.search(r'(?:₹|rs\.?|inr|usd|\$)\s*(\d+(?:,\d{3})*(?:\.\d+)?)', text, re.I)
    date_match = re.search(r'(\d{4}-\d{2}-\d{2})', text)

    weight = float(weight_match.group(1)) if weight_match and float(weight_match.group(1)) > 0 else 1.0
    cost = float(cost_match.group(1).replace(',', '')) if cost_match else 0.0
    parsed_date = date_match.group(1) if date_match else date.today().isoformat()

    return ExtractedReceipt(
        supplierName='Carrier Pending Verification',
        weightTons=weight,
        date=parsed_date,
        cost=cost,
    ).model_dump()


def _call_gemini(
    api_key: str,
    source_type: str,
    text: str,
    images: list[bytes],
    mime_type: str,
    raw_buffer: bytes = b'',
) -> dict:
    from google import genai
    from google.genai import types

    client = genai.Client(api_key=api_key)
    contents: list = [_EXTRACTION_PROMPT]
    if source_type == 'digital_pdf' and text:
        contents.append(f'Receipt Text:\n{text[:8000]}')
    elif images:
        img_mime = mime_type if mime_type.startswith('image/') else 'image/png'
        for img_bytes in images[:2]:
            contents.append(types.Part.from_bytes(data=img_bytes, mime_type=img_mime))
    elif source_type == 'scanned_pdf' and raw_buffer:
        contents.append(types.Part.from_bytes(data=raw_buffer, mime_type='application/pdf'))
    else:
        contents.append('No readable text or image content available.')

    resp = client.models.generate_content(
        model='gemini-2.0-flash',
        contents=contents,
        config=types.GenerateContentConfig(
            response_mime_type='application/json',
            temperature=0,
        ),
    )
    parsed = json.loads(resp.text or '{}')
    return ExtractedReceipt.model_validate(parsed).model_dump()


def _call_openai(
    api_key: str,
    source_type: str,
    text: str,
    images: list[bytes],
    mime_type: str,
) -> dict:
    from openai import OpenAI

    client = OpenAI(api_key=api_key)
    if source_type == 'digital_pdf' and text:
        messages = [
            {'role': 'user', 'content': f'{_EXTRACTION_PROMPT}\n\nReceipt Text:\n{text[:6000]}'}
        ]
    elif images:
        img_mime = mime_type if mime_type.startswith('image/') else 'image/png'
        b64 = base64.b64encode(images[0]).decode('ascii')
        messages = [
            {
                'role': 'user',
                'content': [
                    {'type': 'text', 'text': _EXTRACTION_PROMPT},
                    {'type': 'image_url', 'image_url': {'url': f'data:{img_mime};base64,{b64}'}},
                ],
            }
        ]
    else:
        messages = [{'role': 'user', 'content': _EXTRACTION_PROMPT}]

    resp = client.chat.completions.create(
        model='gpt-4o-mini',
        messages=messages,
        response_format={'type': 'json_object'},
        temperature=0,
    )
    parsed = json.loads(resp.choices[0].message.content or '{}')
    return ExtractedReceipt.model_validate(parsed).model_dump()


def _call_tesseract(images: list[bytes]) -> dict | None:
    if not images:
        return None
    try:
        from PIL import Image
        import pytesseract

        text_chunks = []
        for img_bytes in images[:2]:
            img = Image.open(BytesIO(img_bytes))
            text_chunks.append(pytesseract.image_to_string(img))
        ocr_text = '\n'.join(text_chunks).strip()
        if not ocr_text:
            return None
        return _parse_text_heuristically(ocr_text)
    except Exception:
        return None


def extract_receipt(
    file_buffer: bytes,
    mime_type: str = 'application/octet-stream',
    filename: str = 'receipt',
) -> dict:
    """Run normalized multimodal extraction with ordered provider fallback."""
    source_type, text, images = _normalize_input(file_buffer, mime_type, filename)

    provider_pref = os.getenv('AI_PROVIDER', 'auto').strip().lower()
    gemini_key = os.getenv('GEMINI_API_KEY', '').strip()
    openai_key = os.getenv('OPENAI_API_KEY', '').strip()
    if openai_key.startswith('sk-your-'):
        openai_key = ''

    try_gemini = bool(gemini_key) and provider_pref in ('auto', 'gemini')
    try_openai = bool(openai_key) and provider_pref in ('auto', 'openai')

    if provider_pref != 'fallback':
        if try_gemini:
            try:
                extracted = _call_gemini(gemini_key, source_type, text, images, mime_type, file_buffer)
                return {
                    'extracted': extracted,
                    'provider': 'gemini',
                    'extractionStatus': 'OK',
                    'sourceType': source_type,
                }
            except Exception:
                pass

        if try_openai:
            try:
                extracted = _call_openai(openai_key, source_type, text, images, mime_type)
                return {
                    'extracted': extracted,
                    'provider': 'openai',
                    'extractionStatus': 'OK',
                    'sourceType': source_type,
                }
            except Exception:
                pass

        ocr_result = _call_tesseract(images)
        if ocr_result is not None:
            return {
                'extracted': ocr_result,
                'provider': 'tesseract',
                'extractionStatus': 'OK',
                'sourceType': source_type,
            }

    return {
        'extracted': _parse_text_heuristically(text),
        'provider': 'fallback',
        'extractionStatus': 'FALLBACK',
        'sourceType': source_type,
    }


def extract_freight_document(filename: str, raw_bytes: bytes) -> tuple[dict, str]:
    """Backward-compatible helper returning (extracted_dict, provider)."""
    res = extract_receipt(raw_bytes, 'application/octet-stream', filename)
    return res['extracted'], res['provider']
