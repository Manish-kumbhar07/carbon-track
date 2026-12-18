"""Flask application factory and MySQL/SQLite/JWT/CORS/Blueprint initialization."""

import os
from pathlib import Path
import re
import ssl
from urllib.parse import parse_qs, urlencode, urlsplit, urlunsplit

from dotenv import load_dotenv
from flask import Flask, jsonify
from flask_cors import CORS
from flask_jwt_extended import JWTManager
from sqlalchemy import create_engine, text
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

_SSL_HOSTS = (
    'aivencloud.com',
    'psdb.cloud',
    'tidbcloud.com',
    'railway.app',
    'rlwy.net',
    'rds.amazonaws.com',
)


def _build_ssl_context(verify: bool = False) -> ssl.SSLContext:
    ctx = ssl.create_default_context()
    if not verify:
        ctx.check_hostname = False
        ctx.verify_mode = ssl.CERT_NONE
    return ctx


def _normalize_mysql_url(raw_url: str) -> tuple[str, dict]:
    """Normalize mysql URLs to mysql+pymysql:// and translate SSL query params for PyMySQL."""
    url = raw_url.strip()
    for prefix in ('mysql://', 'mysql+mysqlconnector://', 'mysql+mysqldb://', 'pymysql://'):
        if url.startswith(prefix):
            url = 'mysql+pymysql://' + url[len(prefix):]
            break

    parts = urlsplit(url)
    query = parse_qs(parts.query, keep_blank_values=True)
    connect_args: dict = {}

    if url.startswith('mysql+pymysql://'):
        connect_args['connect_timeout'] = 5

    ssl_param = (
        query.pop('ssl-mode', [None])[0]
        or query.pop('ssl_mode', [None])[0]
        or query.pop('sslmode', [None])[0]
        or query.pop('ssl', [None])[0]
        or query.pop('tls', [None])[0]
    )
    if ssl_param is not None:
        val = str(ssl_param).strip().lower()
        if val in ('verify_identity', 'verify-identity', 'verify_ca', 'verify-ca', 'verify-full'):
            connect_args['ssl'] = _build_ssl_context(verify=True)
        elif val not in ('disabled', 'false', '0', 'off', 'no'):
            connect_args['ssl'] = _build_ssl_context(verify=False)
    elif any(host_hint in (parts.hostname or '').lower() for host_hint in _SSL_HOSTS):
        connect_args['ssl'] = _build_ssl_context(verify=False)

    clean_query = urlencode(query, doseq=True)
    clean_url = urlunsplit((parts.scheme, parts.netloc, parts.path, clean_query, parts.fragment))
    return clean_url, connect_args


def _fallback_sqlite_uri() -> str:
    """Return a writable SQLite path (/tmp on serverless, backend/carbontrack.db locally)."""
    if os.getenv('VERCEL') or not os.access(Path(__file__).resolve().parent, os.W_OK):
        db_path = Path('/tmp/carbontrack.db')
    else:
        db_path = Path(__file__).resolve().parent / 'carbontrack.db'
    return f'sqlite:///{db_path.as_posix()}'


def _can_connect_database(uri: str, connect_args: dict) -> tuple[bool, str]:
    try:
        kwargs: dict = {'pool_pre_ping': True}
        if connect_args:
            kwargs['connect_args'] = connect_args
        engine = create_engine(uri, **kwargs)
        with engine.connect() as conn:
            conn.execute(text('SELECT 1'))
        engine.dispose()
        return True, ''
    except Exception as exc:
        return False, str(getattr(exc, 'orig', exc))


def create_app(test_config: dict | None = None) -> Flask:
    load_dotenv()

    app = Flask(__name__)

    raw_db_url = os.getenv('DATABASE_URL', '').strip()
    connect_args: dict = {}
    db_status = {
        'configured': bool(raw_db_url),
        'dialect': 'sqlite',
        'fallback': False,
        'warning': '',
    }

    if test_config and 'SQLALCHEMY_DATABASE_URI' in test_config:
        app.config['SQLALCHEMY_DATABASE_URI'] = test_config['SQLALCHEMY_DATABASE_URI']
        db_status['dialect'] = 'sqlite' if 'sqlite' in str(test_config['SQLALCHEMY_DATABASE_URI']) else 'mysql'
    elif os.getenv('TESTING'):
        if raw_db_url:
            clean_url, connect_args = _normalize_mysql_url(raw_db_url)
            app.config['SQLALCHEMY_DATABASE_URI'] = clean_url
            db_status['dialect'] = 'mysql'
        else:
            app.config['SQLALCHEMY_DATABASE_URI'] = 'sqlite:///:memory:'
            db_status['dialect'] = 'sqlite'
    elif raw_db_url:
        clean_url, connect_args = _normalize_mysql_url(raw_db_url)
        ok, err_detail = _can_connect_database(clean_url, connect_args)
        if ok:
            app.config['SQLALCHEMY_DATABASE_URI'] = clean_url
            db_status['dialect'] = 'mysql' if 'mysql' in clean_url else 'sql'
        else:
            app.logger.warning('MySQL unavailable (%s); falling back to SQLite storage.', err_detail)
            app.config['SQLALCHEMY_DATABASE_URI'] = _fallback_sqlite_uri()
            connect_args = {}
            db_status['dialect'] = 'sqlite'
            db_status['fallback'] = True
            db_status['warning'] = f'MySQL unreachable ({err_detail}); using SQLite fallback.'
    else:
        app.config['SQLALCHEMY_DATABASE_URI'] = _fallback_sqlite_uri()
        db_status['dialect'] = 'sqlite'
        db_status['fallback'] = True
        db_status['warning'] = 'DATABASE_URL not set; using local SQLite storage.'

    app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False
    is_sqlite = 'sqlite' in str(app.config['SQLALCHEMY_DATABASE_URI'])
    if not is_sqlite:
        engine_opts: dict = {
            'pool_pre_ping': True,
            'pool_recycle': 280,
        }
        if connect_args:
            engine_opts['connect_args'] = connect_args
        app.config['SQLALCHEMY_ENGINE_OPTIONS'] = engine_opts

    jwt_secret = os.getenv('JWT_SECRET_KEY', '').strip()
    if not jwt_secret:
        import secrets
        jwt_secret = secrets.token_hex(32)
    app.config['JWT_SECRET_KEY'] = jwt_secret

    if test_config:
        app.config.update(test_config)

    raw_origins = os.getenv(
        'FRONTEND_ORIGIN',
        'https://carbon-track-ebon.vercel.app,https://carbon-track.vercel.app,http://localhost:3000,http://127.0.0.1:3000,http://localhost:5173,http://127.0.0.1:5173',
    )
    allowed_origins: list = [o.strip() for o in raw_origins.split(',') if o.strip()]
    allowed_origins.extend([
        re.compile(r'^https://[a-z0-9-]+\.vercel\.app$'),
        re.compile(r'^https://[a-z0-9-]+\.run\.app$'),
    ])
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
            detail = str(getattr(exc, 'orig', exc))
            return jsonify({'message': f'Database connection error: {detail}'}), 500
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
        return (
            jsonify(
                {
                    'ok': True,
                    'dbConfigured': db_status['configured'],
                    'dbDialect': db_status['dialect'],
                    'dbFallback': db_status['fallback'],
                }
            ),
            200,
        )

    @app.get('/health')
    def health():
        return jsonify({'status': 'ok', 'service': 'carbontrack-api'}), 200

    return app


app = create_app()


if __name__ == '__main__':
    port = int(os.getenv('FLASK_PORT', '5000'))
    app.run(host='0.0.0.0', port=port, debug=False)
