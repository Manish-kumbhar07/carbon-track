"""Flask application factory and MySQL/JWT/CORS/Blueprint initialization."""

import os

from dotenv import load_dotenv
from flask import Flask, jsonify
from flask_cors import CORS
from flask_jwt_extended import JWTManager

from models import db
from routes.auth import auth_bp
from routes.directory import directory_bp
from routes.documents import documents_bp
from routes.reports import reports_bp
from routes.shipments import shipments_bp
from routes.verify import verify_bp

jwt = JWTManager()


def create_app(test_config: dict | None = None) -> Flask:
    load_dotenv()

    app = Flask(__name__)

    default_db_url = 'mysql+pymysql://root:root1234@localhost:3306/carbontrack'
    app.config['SQLALCHEMY_DATABASE_URI'] = os.getenv('DATABASE_URL', default_db_url)
    app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False
    app.config['JWT_SECRET_KEY'] = os.getenv('JWT_SECRET_KEY', 'dev-change-me-in-production')

    if test_config:
        app.config.update(test_config)

    raw_origins = os.getenv('FRONTEND_ORIGIN', 'http://localhost:5173,http://127.0.0.1:5173')
    parsed_origins = [o.strip() for o in raw_origins.split(',') if o.strip()]
    allowed_origins = list(set(parsed_origins + ['http://localhost:3000', 'http://127.0.0.1:3000']))
    CORS(
        app,
        resources={r'/api/*': {'origins': allowed_origins}},
        supports_credentials=True,
    )

    db.init_app(app)
    jwt.init_app(app)

    @jwt.unauthorized_loader
    def handle_missing_jwt(err_str):
        return jsonify({'message': err_str or 'Authorization token required.'}), 401

    @jwt.invalid_token_loader
    def handle_invalid_jwt(err_str):
        return jsonify({'message': err_str or 'Invalid authorization token.'}), 401

    app.register_blueprint(auth_bp)
    app.register_blueprint(shipments_bp)
    app.register_blueprint(documents_bp)
    app.register_blueprint(reports_bp)
    app.register_blueprint(directory_bp)
    app.register_blueprint(verify_bp)

    @app.get('/api/health')
    def api_health():
        return jsonify({'ok': True}), 200

    @app.get('/health')
    def health():
        return jsonify({'status': 'ok', 'service': 'carbontrack-api'}), 200

    return app


app = create_app()


if __name__ == '__main__':
    port = int(os.getenv('FLASK_PORT', '5000'))
    app.run(host='0.0.0.0', port=port, debug=False)
