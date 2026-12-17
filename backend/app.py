"""Flask application factory and MySQL/JWT/CORS/Blueprint initialization."""

import os

from dotenv import load_dotenv
from flask import Flask, jsonify
from flask_cors import CORS
from flask_jwt_extended import JWTManager
from sqlalchemy.exc import SQLAlchemyError

from models import EmissionFactor, db
from routes.auth import auth_bp
from routes.directory import directory_bp
from routes.documents import documents_bp
from routes.reports import reports_bp
from routes.shipments import shipments_bp
from routes.verify import verify_bp

jwt = JWTManager()

_DEFAULT_FACTORS = (
    ('Road-Light Truck', 'Road', 'Light Truck', '0.0900'),
    ('Road-Heavy Truck', 'Road', 'Heavy Truck', '0.0800'),
    ('Rail-Rail Freight', 'Rail', 'Rail Freight', '0.0300'),
    ('Sea-Sea Freight', 'Sea', 'Sea Freight', '0.0160'),
    ('Air-Air Freight', 'Air', 'Air Freight', '0.6000'),
)


def create_app(test_config: dict | None = None) -> Flask:
    load_dotenv()

    app = Flask(__name__)

    db_url = os.getenv('DATABASE_URL', '').strip()
    if test_config and 'SQLALCHEMY_DATABASE_URI' in test_config:
        app.config['SQLALCHEMY_DATABASE_URI'] = test_config['SQLALCHEMY_DATABASE_URI']
    elif os.getenv('TESTING'):
        app.config['SQLALCHEMY_DATABASE_URI'] = db_url or 'sqlite:///:memory:'
    else:
        app.config['SQLALCHEMY_DATABASE_URI'] = db_url or 'mysql+pymysql://unconfigured/carbontrack'

    app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False
    if not (test_config and 'sqlite' in str(test_config.get('SQLALCHEMY_DATABASE_URI', ''))):
        app.config['SQLALCHEMY_ENGINE_OPTIONS'] = {
            'pool_pre_ping': True,
            'pool_recycle': 280,
        }
    app.config['JWT_SECRET_KEY'] = os.getenv('JWT_SECRET_KEY', 'dev-change-me-in-production')

    if test_config:
        app.config.update(test_config)

    raw_origins = os.getenv(
        'FRONTEND_ORIGIN',
        'https://carbon-track-ebon.vercel.app,https://carbon-track.vercel.app,http://localhost:5173,http://127.0.0.1:5173',
    )
    allowed_origins = [o.strip() for o in raw_origins.split(',') if o.strip()]
    CORS(
        app,
        resources={r'/api/*': {'origins': allowed_origins}},
        supports_credentials=True,
    )

    db.init_app(app)
    jwt.init_app(app)

    schema_ready = {'done': False}

    @app.before_request
    def ensure_db_configured_and_seeded():
        if test_config or schema_ready['done']:
            return None
        if not os.getenv('DATABASE_URL', '').strip():
            return (
                jsonify(
                    {
                        'message': (
                            'DATABASE_URL is not configured. '
                            'Add a cloud MySQL DATABASE_URL in Vercel Environment Variables.'
                        )
                    }
                ),
                500,
            )
        try:
            db.create_all()
            if EmissionFactor.query.count() == 0:
                from decimal import Decimal

                for fid, mode, vehicle, factor in _DEFAULT_FACTORS:
                    if db.session.get(EmissionFactor, fid) is None:
                        db.session.add(
                            EmissionFactor(
                                id=fid,
                                mode=mode,
                                vehicle=vehicle,
                                factor=Decimal(factor),
                                version='GLEC_v3',
                                source='GLEC Framework / ISO 14083',
                            )
                        )
                db.session.commit()
            schema_ready['done'] = True
        except SQLAlchemyError as exc:
            db.session.rollback()
            return jsonify({'message': f'Database connection error: {exc.__class__.__name__}'}), 500
        return None

    @jwt.unauthorized_loader
    def handle_missing_jwt(err_str):
        return jsonify({'message': err_str or 'Authorization token required.'}), 401

    @jwt.invalid_token_loader
    def handle_invalid_jwt(err_str):
        return jsonify({'message': err_str or 'Invalid authorization token.'}), 401

    @app.errorhandler(Exception)
    def handle_unexpected_error(exc):
        return jsonify({'message': f'Server error: {exc.__class__.__name__}'}), 500

    app.register_blueprint(auth_bp)
    app.register_blueprint(shipments_bp)
    app.register_blueprint(documents_bp)
    app.register_blueprint(reports_bp)
    app.register_blueprint(directory_bp)
    app.register_blueprint(verify_bp)

    @app.get('/api/health')
    def api_health():
        return jsonify({'ok': True, 'dbConfigured': bool(os.getenv('DATABASE_URL', '').strip())}), 200

    @app.get('/health')
    def health():
        return jsonify({'status': 'ok', 'service': 'carbontrack-api'}), 200

    return app


app = create_app()


if __name__ == '__main__':
    port = int(os.getenv('FLASK_PORT', '5000'))
    app.run(host='0.0.0.0', port=port, debug=False)
