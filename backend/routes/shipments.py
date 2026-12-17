"""Tenant-isolated shipment ledger routes."""

from datetime import date
from decimal import Decimal

from flask import Blueprint, jsonify, request
from flask_jwt_extended import get_jwt, jwt_required

from lib.calculator import calculate_emissions
from models import ALLOWED_DATA_SOURCES, Document, EmissionFactor, Shipment, db

shipments_bp = Blueprint('shipments', __name__, url_prefix='/api/shipments')


def _serialize_shipment(s: Shipment) -> dict:
    return {
        'id': s.id,
        'organizationId': s.organization_id,
        'supplierName': s.supplier_name,
        'distanceKm': float(s.distance_km),
        'weightTons': float(s.weight_tons),
        'mode': s.transport_mode,
        'vehicle': s.vehicle_type,
        'co2eKg': float(s.co2e),
        'uncertainty': float(s.uncertainty),
        'factorVersion': s.factor_version,
        'dataSource': s.data_source,
        'documentId': s.document_id,
        'date': s.date.isoformat() if s.date else None,
        'createdAt': s.created_at.isoformat() if s.created_at else None,
    }


@shipments_bp.get('')
@jwt_required()
def list_shipments():
    org_id = get_jwt().get('organization_id')
    rows = (
        Shipment.query.filter_by(organization_id=org_id)
        .order_by(Shipment.created_at.desc())
        .all()
    )
    return jsonify({'shipments': [_serialize_shipment(s) for s in rows]}), 200


@shipments_bp.post('')
@jwt_required()
def create_shipment():
    org_id = get_jwt().get('organization_id')
    data = request.get_json(silent=True) or {}

    supplier_name = str(data.get('supplierName') or '').strip()
    mode = str(data.get('mode') or '').strip()
    vehicle = str(data.get('vehicle') or '').strip()
    data_source = str(data.get('dataSource') or 'MANUAL').strip().upper()
    document_id = data.get('documentId') or None

    if not supplier_name:
        return jsonify({'message': 'supplierName is required.'}), 400
    if data_source not in ALLOWED_DATA_SOURCES:
        return jsonify({'message': 'dataSource must be MANUAL or AI_EXTRACTED.'}), 400

    try:
        distance_km = Decimal(str(data.get('distanceKm')))
        weight_tons = Decimal(str(data.get('weightTons')))
    except Exception:
        return jsonify({'message': 'distanceKm and weightTons must be valid numbers.'}), 400

    if distance_km <= 0 or weight_tons <= 0:
        return jsonify({'message': 'distanceKm and weightTons must be greater than zero.'}), 400

    try:
        ship_date = date.fromisoformat(str(data.get('date') or date.today().isoformat()))
    except ValueError:
        return jsonify({'message': 'date must be YYYY-MM-DD.'}), 400

    factor_row = EmissionFactor.query.filter_by(mode=mode, vehicle=vehicle).first()
    if not factor_row:
        return jsonify({'message': f'Unsupported mode/vehicle: {mode} / {vehicle}.'}), 400

    if document_id:
        doc = Document.query.filter_by(id=document_id, organization_id=org_id).first()
        if not doc:
            return jsonify({'message': 'Referenced document not found for organization.'}), 404
        if Shipment.query.filter_by(document_id=document_id).first():
            return jsonify({'message': 'Document is already linked to a shipment.'}), 409

    calc = calculate_emissions(weight_tons, distance_km, factor_row.factor)

    shipment = Shipment(
        organization_id=org_id,
        supplier_name=supplier_name,
        distance_km=distance_km,
        weight_tons=weight_tons,
        transport_mode=factor_row.mode,
        vehicle_type=factor_row.vehicle,
        co2e=calc['co2e_decimal'],
        uncertainty=Decimal(str(calc['uncertainty'])),
        factor_version=factor_row.version,
        data_source=data_source,
        document_id=document_id,
        date=ship_date,
    )
    db.session.add(shipment)
    db.session.commit()

    return jsonify({'shipment': _serialize_shipment(shipment)}), 201
