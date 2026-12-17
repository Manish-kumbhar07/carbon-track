"""Idempotent database schema creation and GLEC v3 emission factor seeding."""

from decimal import Decimal

from app import app
from models import EmissionFactor, db

GLEC_V3_FACTORS = [
    {
        'id': 'Road-Light Truck',
        'mode': 'Road',
        'vehicle': 'Light Truck',
        'factor': Decimal('0.0900'),
        'version': 'GLEC_v3',
        'source': 'GLEC Framework / ISO 14083',
    },
    {
        'id': 'Road-Heavy Truck',
        'mode': 'Road',
        'vehicle': 'Heavy Truck',
        'factor': Decimal('0.0800'),
        'version': 'GLEC_v3',
        'source': 'GLEC Framework / ISO 14083',
    },
    {
        'id': 'Rail-Rail Freight',
        'mode': 'Rail',
        'vehicle': 'Rail Freight',
        'factor': Decimal('0.0300'),
        'version': 'GLEC_v3',
        'source': 'GLEC Framework / ISO 14083',
    },
    {
        'id': 'Sea-Sea Freight',
        'mode': 'Sea',
        'vehicle': 'Sea Freight',
        'factor': Decimal('0.0160'),
        'version': 'GLEC_v3',
        'source': 'GLEC Framework / ISO 14083',
    },
    {
        'id': 'Air-Air Freight',
        'mode': 'Air',
        'vehicle': 'Air Freight',
        'factor': Decimal('0.6000'),
        'version': 'GLEC_v3',
        'source': 'GLEC Framework / ISO 14083',
    },
]


def seed_emission_factors() -> int:
    """Create tables and idempotently insert the 5 GLEC v3 emission factors."""
    db.create_all()
    inserted = 0

    for item in GLEC_V3_FACTORS:
        existing = db.session.get(EmissionFactor, item['id'])
        if existing is None:
            db.session.add(EmissionFactor(**item))
            inserted += 1
        else:
            existing.mode = item['mode']
            existing.vehicle = item['vehicle']
            existing.factor = item['factor']
            existing.version = item['version']
            existing.source = item['source']

    db.session.commit()
    return inserted


if __name__ == '__main__':
    with app.app_context():
        added = seed_emission_factors()
        total = EmissionFactor.query.count()
        print(f'Seed complete: {added} inserted, {total} total emission factors.')
