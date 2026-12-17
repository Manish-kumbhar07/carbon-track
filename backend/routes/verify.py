"""Public SHA-256 document verification route."""

from flask import Blueprint, jsonify

from models import Document, Organization, Shipment, db

verify_bp = Blueprint('verify', __name__, url_prefix='/api/verify')


@verify_bp.get('/<file_hash>')
def verify_hash(file_hash: str):
    cleaned = file_hash.strip().lower()
    doc = Document.query.filter_by(file_hash=cleaned).first()
    if not doc:
        return jsonify({'verified': False, 'message': 'No matching document hash found.'}), 404

    org = db.session.get(Organization, doc.organization_id)
    shipment = Shipment.query.filter_by(document_id=doc.id).first()

    return jsonify(
        {
            'verified': True,
            'document': {
                'id': doc.id,
                'fileHash': doc.file_hash,
                'createdAt': doc.created_at.isoformat() if doc.created_at else None,
            },
            'organization': {
                'id': org.id if org else doc.organization_id,
                'name': org.name if org else 'Unknown',
            },
            'shipment': {
                'id': shipment.id,
                'co2eKg': float(shipment.co2e),
                'uncertainty': float(shipment.uncertainty),
                'factorVersion': shipment.factor_version,
                'dataSource': shipment.data_source,
            }
            if shipment
            else None,
        }
    ), 200
