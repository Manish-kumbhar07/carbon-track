"""Public B2B supplier directory and company profile routes."""

from flask import Blueprint, jsonify, request

from models import Organization, Shipment, db

directory_bp = Blueprint('directory', __name__, url_prefix='/api')


def _summarize_org(org: Organization) -> dict:
    shipments = Shipment.query.filter_by(organization_id=org.id).all()
    total_co2 = sum(float(s.co2e) for s in shipments)
    total_tons = sum(float(s.weight_tons) for s in shipments)
    ai_count = sum(1 for s in shipments if s.data_source == 'AI_EXTRACTED')
    count = len(shipments)
    intensity = round(total_co2 / total_tons, 2) if total_tons > 0 else 0.0
    ai_pct = round((ai_count / count) * 100) if count > 0 else 0

    return {
        'id': org.id,
        'name': org.name,
        'industry': org.industry or 'General Freight',
        'location': org.location or '—',
        'shipmentCount': count,
        'totalCo2eKg': round(total_co2, 2),
        'totalTons': round(total_tons, 2),
        'intensityKgPerTon': intensity,
        'aiVerifiedPct': ai_pct,
    }


@directory_bp.get('/directory')
def list_directory():
    industry = (request.args.get('industry') or '').strip()
    query = Organization.query
    if industry and industry.lower() != 'all':
        query = query.filter(Organization.industry.ilike(f'%{industry}%'))

    orgs = query.order_by(Organization.created_at.desc()).all()
    return jsonify({'companies': [_summarize_org(o) for o in orgs]}), 200


@directory_bp.get('/company/<org_id>')
def get_company(org_id: str):
    org = db.session.get(Organization, org_id)
    if not org:
        return jsonify({'message': 'Company not found.'}), 404
    return jsonify({'company': _summarize_org(org)}), 200
