"""Tenant isolation and exact Decimal calculation helpers."""

from decimal import Decimal, ROUND_HALF_UP

from flask_jwt_extended import get_jwt

from models import Document, Shipment


def get_jwt_organization_id() -> str:
    """Extract the authenticated tenant organization_id from JWT claims."""
    claims = get_jwt()
    org_id = claims.get('organization_id')
    if not org_id:
        raise ValueError('Missing organization_id claim in JWT')
    return str(org_id)


def scoped_shipments_query(organization_id: str):
    """Return a Shipment query strictly filtered by tenant organization_id."""
    return Shipment.query.filter_by(organization_id=organization_id)


def scoped_documents_query(organization_id: str):
    """Return a Document query strictly filtered by tenant organization_id."""
    return Document.query.filter_by(organization_id=organization_id)


def compute_co2e_decimal(
    weight_tons: Decimal,
    distance_km: Decimal,
    factor: Decimal,
) -> Decimal:
    """Compute kg CO2e using exact Decimal arithmetic (never float)."""
    raw = Decimal(weight_tons) * Decimal(distance_km) * Decimal(factor)
    return raw.quantize(Decimal('0.01'), rounding=ROUND_HALF_UP)
