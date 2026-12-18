"""Authentication and workspace identity routes."""

from flask import Blueprint, jsonify, request
from flask_jwt_extended import create_access_token, get_jwt, get_jwt_identity, jwt_required

from models import ALLOWED_ROLES, Organization, User, db

auth_bp = Blueprint('auth', __name__, url_prefix='/api/auth')


def _serialize_auth_payload(user: User, org: Organization) -> dict:
    return {
        'user': {
            'id': user.id,
            'email': user.email,
            'role': user.role,
            'organizationId': org.id,
        },
        'organization': {
            'id': org.id,
            'name': org.name,
            'industry': org.industry,
            'location': org.location,
        },
    }


@auth_bp.post('/register')
def register():
    data = request.get_json(silent=True) or {}
    email = str(data.get('email', '')).strip().lower()
    password = str(data.get('password', ''))
    org_name = str(data.get('companyName') or data.get('organizationName') or '').strip()
    industry = str(data.get('industry') or '').strip()
    location = str(data.get('location') or '').strip()
    role = str(data.get('role') or 'SME_ADMIN').strip().upper()

    if not email or '@' not in email:
        return jsonify({'message': 'Valid email is required.'}), 400
    if len(password) < 8:
        return jsonify({'message': 'Password must be at least 8 characters.'}), 400
    if not org_name:
        org_name = email.split('@')[0]
    if role not in ALLOWED_ROLES:
        return jsonify({'message': 'Invalid role.'}), 400
    if User.query.filter_by(email=email).first():
        return jsonify({'message': 'Email is already registered.'}), 409

    org = Organization(name=org_name, industry=industry, location=location)
    db.session.add(org)
    db.session.flush()

    user = User(email=email, role=role, organization_id=org.id)
    user.set_password(password)
    db.session.add(user)
    db.session.commit()

    token = create_access_token(
        identity=user.id,
        additional_claims={'organization_id': org.id, 'role': user.role},
    )
    payload = _serialize_auth_payload(user, org)
    payload['token'] = token
    return jsonify(payload), 201


@auth_bp.post('/login')
def login():
    data = request.get_json(silent=True) or {}
    email = str(data.get('email', '')).strip().lower()
    password = str(data.get('password', ''))

    if not email or not password:
        return jsonify({'message': 'Email and password are required.'}), 400

    user = User.query.filter_by(email=email).first()
    if not user or not user.check_password(password):
        return jsonify({'message': 'Invalid email or password.'}), 401

    org = db.session.get(Organization, user.organization_id)
    if not org:
        return jsonify({'message': 'Organization not found.'}), 404
    token = create_access_token(
        identity=user.id,
        additional_claims={'organization_id': org.id, 'role': user.role},
    )
    payload = _serialize_auth_payload(user, org)
    payload['token'] = token
    return jsonify(payload), 200


@auth_bp.get('/me')
@jwt_required()
def me():
    user_id = get_jwt_identity()
    org_id = get_jwt().get('organization_id')
    user = User.query.filter_by(id=user_id, organization_id=org_id).first()
    if not user:
        return jsonify({'message': 'User not found.'}), 404
    org = db.session.get(Organization, org_id)
    if not org:
        return jsonify({'message': 'Organization not found.'}), 404
    return jsonify(_serialize_auth_payload(user, org)), 200


@auth_bp.post('/logout')
def logout_route():
    return jsonify({'ok': True}), 200
