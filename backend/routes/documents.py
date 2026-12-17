"""Document upload, SHA-256 sealing, and multimodal freight extraction routes."""

from flask import Blueprint, jsonify, request
from flask_jwt_extended import get_jwt, jwt_required

from lib.ai_extract import extract_receipt
from lib.hash import sha256_bytes
from models import Document, db

documents_bp = Blueprint('documents', __name__, url_prefix='/api/documents')


@documents_bp.post('/extract')
@jwt_required()
def extract_document():
    org_id = get_jwt().get('organization_id')
    if 'file' not in request.files:
        return jsonify({'message': 'Multipart file field is required.'}), 400

    file = request.files['file']
    filename = file.filename or 'freight-document'
    mime_type = file.mimetype or 'application/octet-stream'
    raw_bytes = file.read()
    if not raw_bytes:
        return jsonify({'message': 'Uploaded file is empty.'}), 400

    file_hash = sha256_bytes(raw_bytes)
    existing = Document.query.filter_by(file_hash=file_hash).first()
    if existing:
        if existing.organization_id != org_id:
            return jsonify({'message': 'Document hash already registered.'}), 409
        saved_meta = existing.extracted_data or {}
        extracted = saved_meta.get('extracted', saved_meta)
        return jsonify(
            {
                'documentId': existing.id,
                'fileHash': existing.file_hash,
                'extracted': extracted,
                'provider': saved_meta.get('provider', 'fallback'),
                'extractionStatus': saved_meta.get('extractionStatus', 'FALLBACK'),
                'sourceType': saved_meta.get('sourceType', 'digital_pdf'),
                'duplicate': True,
            }
        ), 200

    result = extract_receipt(raw_bytes, mime_type, filename)

    doc = Document(
        organization_id=org_id,
        file_url=f'uploads/{org_id}/{filename}',
        file_hash=file_hash,
        extracted_data={
            'extracted': result['extracted'],
            'provider': result['provider'],
            'extractionStatus': result['extractionStatus'],
            'sourceType': result['sourceType'],
        },
    )
    db.session.add(doc)
    db.session.commit()

    return jsonify(
        {
            'documentId': doc.id,
            'fileHash': doc.file_hash,
            'extracted': result['extracted'],
            'provider': result['provider'],
            'extractionStatus': result['extractionStatus'],
            'sourceType': result['sourceType'],
        }
    ), 201
