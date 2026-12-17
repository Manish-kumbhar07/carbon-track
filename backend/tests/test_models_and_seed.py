"""Unit tests for CarbonTrack SQLAlchemy models, idempotent seed, and tenant isolation."""

from datetime import date
from decimal import Decimal
from pathlib import Path
import sys

import pytest
from sqlalchemy.exc import IntegrityError

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app import create_app
from models import Document, EmissionFactor, Organization, Shipment, User, db
from seed import seed_emission_factors
from tenant import compute_co2e_decimal, scoped_documents_query, scoped_shipments_query


@pytest.fixture()
def app_ctx():
    test_app = create_app(
        {
            'SQLALCHEMY_DATABASE_URI': 'sqlite:///:memory:',
            'TESTING': True,
            'JWT_SECRET_KEY': 'test-secret',
        }
    )
    with test_app.app_context():
        db.create_all()
        yield test_app
        db.session.remove()
        db.drop_all()


def test_seed_is_idempotent_and_uses_exact_decimals(app_ctx):
    first_added = seed_emission_factors()
    second_added = seed_emission_factors()

    assert first_added == 5
    assert second_added == 0
    assert EmissionFactor.query.count() == 5

    heavy = db.session.get(EmissionFactor, 'Road-Heavy Truck')
    assert heavy is not None
    assert heavy.factor == Decimal('0.0800')
    assert heavy.version == 'GLEC_v3'
    assert heavy.source == 'GLEC Framework / ISO 14083'

    # Ensure no fake companies/users/shipments were seeded
    assert Organization.query.count() == 0
    assert User.query.count() == 0
    assert Shipment.query.count() == 0


def test_document_file_hash_unique_constraint(app_ctx):
    org = Organization(name='Test Supplier', industry='Logistics', location='Pune')
    db.session.add(org)
    db.session.commit()

    sha = 'a' * 64
    doc1 = Document(organization_id=org.id, file_url='/files/1.pdf', file_hash=sha)
    db.session.add(doc1)
    db.session.commit()

    doc2 = Document(organization_id=org.id, file_url='/files/2.pdf', file_hash=sha)
    db.session.add(doc2)
    with pytest.raises(IntegrityError):
        db.session.commit()
    db.session.rollback()


def test_tenant_isolation_and_decimal_shipment_snapshot(app_ctx):
    org_a = Organization(name='Org A')
    org_b = Organization(name='Org B')
    db.session.add_all([org_a, org_b])
    db.session.commit()

    user_a = User(email='a@example.com', role='SME_ADMIN', organization_id=org_a.id)
    user_a.set_password('strongpass123')
    assert user_a.check_password('strongpass123')
    assert not user_a.check_password('wrong')
    db.session.add(user_a)

    co2 = compute_co2e_decimal(Decimal('10.0'), Decimal('250.0'), Decimal('0.0800'))
    assert co2 == Decimal('200.00')

    s_a = Shipment(
        organization_id=org_a.id,
        supplier_name='Carrier A',
        distance_km=Decimal('250.00'),
        weight_tons=Decimal('10.0000'),
        transport_mode='Road',
        vehicle_type='Heavy Truck',
        co2e=co2,
        data_source='MANUAL',
        date=date(2026, 12, 1),
    )
    s_b = Shipment(
        organization_id=org_b.id,
        supplier_name='Carrier B',
        distance_km=Decimal('100.00'),
        weight_tons=Decimal('5.0000'),
        transport_mode='Rail',
        vehicle_type='Rail Freight',
        co2e=Decimal('15.00'),
        data_source='MANUAL',
        date=date(2026, 12, 1),
    )
    db.session.add_all([s_a, s_b])
    db.session.commit()

    assert s_a.uncertainty == Decimal('12.00')
    assert s_a.factor_version == 'GLEC_v3'

    a_shipments = scoped_shipments_query(org_a.id).all()
    assert len(a_shipments) == 1
    assert a_shipments[0].id == s_a.id
    assert scoped_documents_query(org_a.id).count() == 0
