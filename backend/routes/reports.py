"""ReportLab PDF disclosure streaming routes."""

import os

from flask import Blueprint, Response, jsonify
from flask_jwt_extended import get_jwt, jwt_required

from lib.pdf import build_shipment_pdf
from models import Document, Organization, Shipment, db

reports_bp = Blueprint('reports', __name__, url_prefix='/api/reports')


@reports_bp.get('/<shipment_id>')
@jwt_required()
def download_shipment_report(shipment_id: str):
    org_id = get_jwt().get('organization_id')
    shipment = Shipment.query.filter_by(id=shipment_id, organization_id=org_id).first()
    if not shipment:
        return jsonify({'message': 'Shipment not found.'}), 404

    org = db.session.get(Organization, org_id)
    doc = db.session.get(Document, shipment.document_id) if shipment.document_id else None
    frontend_origin = os.getenv('FRONTEND_ORIGIN', 'http://localhost:3000').rstrip('/')
    verify_ref = doc.file_hash if doc else shipment.id
    verify_url = f'{frontend_origin}/#/verify?hash={verify_ref}'

    pdf_bytes = build_shipment_pdf(
        org_name=org.name if org else 'Organization',
        supplier_name=shipment.supplier_name,
        weight_tons=str(shipment.weight_tons),
        distance_km=str(shipment.distance_km),
        transport_mode=shipment.transport_mode,
        vehicle_type=shipment.vehicle_type,
        co2e=str(shipment.co2e),
        uncertainty=str(shipment.uncertainty),
        factor_version=shipment.factor_version,
        data_source=shipment.data_source,
        verification_url=verify_url,
        shipment_date=shipment.date.isoformat() if shipment.date else '',
        file_hash=doc.file_hash if doc else None,
    )

    return Response(
        pdf_bytes,
        mimetype='application/pdf',
        headers={
            'Content-Disposition': f'inline; filename="carbontrack-report-{shipment.id[:8]}.pdf"'
        },
    )
