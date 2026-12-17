"""SQLAlchemy data layer for CarbonTrack (MySQL)."""

from datetime import datetime, timezone
from decimal import Decimal
import uuid

import bcrypt
from flask_sqlalchemy import SQLAlchemy

db = SQLAlchemy()

ALLOWED_ROLES = ('SME_ADMIN', 'BUYER')
ALLOWED_MODES = ('Road', 'Rail', 'Sea', 'Air')
ALLOWED_VEHICLES = (
    'Light Truck',
    'Heavy Truck',
    'Rail Freight',
    'Sea Freight',
    'Air Freight',
)
ALLOWED_DATA_SOURCES = ('MANUAL', 'AI_EXTRACTED')


def _utc_now() -> datetime:
    return datetime.now(timezone.utc)


def _uuid_str() -> str:
    return str(uuid.uuid4())


class Organization(db.Model):
    """SME supplier or buyer organization (tenant root)."""

    __tablename__ = 'organizations'

    id = db.Column(db.String(36), primary_key=True, default=_uuid_str)
    name = db.Column(db.String(255), nullable=False)
    industry = db.Column(db.String(120), nullable=False, default='')
    location = db.Column(db.String(120), nullable=False, default='')
    created_at = db.Column(db.DateTime(timezone=True), nullable=False, default=_utc_now)

    users = db.relationship(
        'User',
        back_populates='organization',
        cascade='all, delete-orphan',
        lazy='select',
    )
    shipments = db.relationship(
        'Shipment',
        back_populates='organization',
        cascade='all, delete-orphan',
        lazy='select',
    )
    documents = db.relationship(
        'Document',
        back_populates='organization',
        cascade='all, delete-orphan',
        lazy='select',
    )


class User(db.Model):
    """Authenticated workspace user scoped to an Organization."""

    __tablename__ = 'users'

    id = db.Column(db.String(36), primary_key=True, default=_uuid_str)
    email = db.Column(db.String(255), unique=True, index=True, nullable=False)
    password_hash = db.Column(db.String(255), nullable=False)
    role = db.Column(
        db.Enum(*ALLOWED_ROLES, name='user_role_enum'),
        nullable=False,
        default='SME_ADMIN',
    )
    organization_id = db.Column(
        db.String(36),
        db.ForeignKey('organizations.id', ondelete='CASCADE'),
        nullable=False,
        index=True,
    )
    created_at = db.Column(db.DateTime(timezone=True), nullable=False, default=_utc_now)

    organization = db.relationship('Organization', back_populates='users')

    def set_password(self, raw_password: str) -> None:
        salt = bcrypt.gensalt()
        self.password_hash = bcrypt.hashpw(raw_password.encode('utf-8'), salt).decode('utf-8')

    def check_password(self, raw_password: str) -> bool:
        return bcrypt.checkpw(
            raw_password.encode('utf-8'),
            self.password_hash.encode('utf-8'),
        )


class EmissionFactor(db.Model):
    """Versioned GLEC v3 / ISO 14083 transport emission factors (kg CO2e per ton-km)."""

    __tablename__ = 'emission_factors'

    id = db.Column(db.String(100), primary_key=True)
    mode = db.Column(
        db.Enum(*ALLOWED_MODES, name='transport_mode_enum'),
        nullable=False,
    )
    vehicle = db.Column(db.String(100), nullable=False)
    factor = db.Column(db.Numeric(10, 4), nullable=False)
    version = db.Column(db.String(50), nullable=False, default='GLEC_v3')
    source = db.Column(
        db.String(255),
        nullable=False,
        default='GLEC Framework / ISO 14083',
    )


class Document(db.Model):
    """Uploaded freight receipt or bill of lading sealed by SHA-256 hash."""

    __tablename__ = 'documents'

    id = db.Column(db.String(36), primary_key=True, default=_uuid_str)
    organization_id = db.Column(
        db.String(36),
        db.ForeignKey('organizations.id', ondelete='CASCADE'),
        nullable=False,
        index=True,
    )
    file_url = db.Column(db.String(512), nullable=False)
    file_hash = db.Column(db.String(64), unique=True, index=True, nullable=False)
    extracted_data = db.Column(db.JSON, nullable=True)
    created_at = db.Column(db.DateTime(timezone=True), nullable=False, default=_utc_now)

    organization = db.relationship('Organization', back_populates='documents')
    shipment = db.relationship('Shipment', back_populates='document', uselist=False)


class Shipment(db.Model):
    """Scope 3 Category 4 & 9 freight shipment record with factor & uncertainty snapshot."""

    __tablename__ = 'shipments'

    id = db.Column(db.String(36), primary_key=True, default=_uuid_str)
    organization_id = db.Column(
        db.String(36),
        db.ForeignKey('organizations.id', ondelete='CASCADE'),
        nullable=False,
        index=True,
    )
    supplier_name = db.Column(db.String(255), nullable=False)
    distance_km = db.Column(db.Numeric(12, 2), nullable=False)
    weight_tons = db.Column(db.Numeric(12, 4), nullable=False)
    transport_mode = db.Column(db.String(50), nullable=False)
    vehicle_type = db.Column(db.String(100), nullable=False)
    co2e = db.Column(db.Numeric(12, 2), nullable=False)
    uncertainty = db.Column(db.Numeric(5, 2), nullable=False, default=Decimal('12.00'))
    factor_version = db.Column(db.String(50), nullable=False, default='GLEC_v3')
    data_source = db.Column(
        db.Enum(*ALLOWED_DATA_SOURCES, name='data_source_enum'),
        nullable=False,
        default='MANUAL',
    )
    document_id = db.Column(
        db.String(36),
        db.ForeignKey('documents.id', ondelete='SET NULL'),
        nullable=True,
        unique=True,
    )
    date = db.Column(db.Date, nullable=False)
    created_at = db.Column(db.DateTime(timezone=True), nullable=False, default=_utc_now)

    organization = db.relationship('Organization', back_populates='shipments')
    document = db.relationship('Document', back_populates='shipment')
