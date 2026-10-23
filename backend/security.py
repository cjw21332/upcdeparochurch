"""Shared authentication, request limits and private response caching."""
import hashlib
import os
import secrets
import certifi
from functools import wraps

from bson import ObjectId
from flask import request, jsonify, make_response
from flask_caching import Cache
from flask_limiter import Limiter
from flask_limiter.util import get_remote_address
from itsdangerous import URLSafeTimedSerializer, BadSignature
from redis.exceptions import RedisError
from redis import Redis
from pymongo.errors import PyMongoError
from werkzeug.middleware.proxy_fix import ProxyFix
from werkzeug.security import check_password_hash

cache = Cache()
limiter = Limiter(key_func=get_remote_address, default_limits=['120 per minute', '3000 per hour'],
                  headers_enabled=True, key_prefix='upc-api')


def init_security(app):
    production = os.getenv('APP_ENV') == 'production'
    redis_url = os.getenv('REDIS_URL')
    mongo_uri = os.getenv('MONGODB_URI')
    mongo_shared = production and not redis_url and bool(mongo_uri)
    password_hash = os.getenv('ADMIN_PASSWORD_HASH', '')
    secret = os.getenv('SECRET_KEY', '')
    if production and (len(secret) < 32 or not password_hash or not (redis_url or mongo_uri)):
        raise RuntimeError('Production requires SECRET_KEY (32+ characters), ADMIN_PASSWORD_HASH and shared Redis or MongoDB storage')
    app.secret_key = secret or secrets.token_hex(32)
    app.config.update(MAX_CONTENT_LENGTH=32 * 1024,
                      RATELIMIT_STORAGE_URI=redis_url or (mongo_uri if mongo_shared else 'memory://'),
                      RATELIMIT_STORAGE_OPTIONS=({'socket_connect_timeout': 2, 'socket_timeout': 2} if redis_url else {
                          'database_name': os.getenv('DATABASE_NAME', 'upc_deparo_church'),
                          'counter_collection_name': 'api_rate_limits', 'window_collection_name': 'api_rate_windows',
                          'tls': True, 'tlsCAFile': certifi.where(),
                          'connectTimeoutMS': 5000, 'serverSelectionTimeoutMS': 5000,
                          'socketTimeoutMS': 5000, 'waitQueueTimeoutMS': 3000, 'maxPoolSize': 10,
                      } if mongo_shared else {}),
                      CACHE_TYPE='RedisCache' if redis_url else ('mongo_cache.MongoCache' if mongo_shared else 'SimpleCache'),
                      CACHE_REDIS_HOST=(Redis.from_url(redis_url, socket_connect_timeout=2, socket_timeout=2)
                                        if redis_url else 'localhost'),
                      CACHE_KEY_PREFIX='upc-private:', CACHE_DEFAULT_TIMEOUT=15)
    # Only trust forwarded client addresses when the deployment has a known proxy.
    hops = int(os.getenv('TRUSTED_PROXY_HOPS', '0'))
    if hops:
        app.wsgi_app = ProxyFix(app.wsgi_app, x_for=hops, x_proto=hops)
    cache.init_app(app)
    limiter.init_app(app)
    signer = URLSafeTimedSerializer(app.secret_key, salt='admin-access')
    credential_version = hashlib.sha256(password_hash.encode()).hexdigest()

    @app.post('/api/auth/login')
    @limiter.limit('5 per minute;30 per hour')
    def login():
        data = request.get_json(silent=True)
        password = data.get('password') if isinstance(data, dict) else None
        if not isinstance(password, str) or not 1 <= len(password) <= 256:
            return jsonify(status='error', message='A valid password is required'), 400
        if not password_hash:
            return jsonify(status='error', message='Admin access is not configured'), 503
        if not check_password_hash(password_hash, password):
            return jsonify(status='error', message='Incorrect password'), 401
        token = signer.dumps({'role': 'admin', 'credential': credential_version})
        return jsonify(status='success', data={'token': token, 'expiresIn': 3600})

    @app.before_request
    def protect_requests():
        if request.method == 'OPTIONS':
            return None
        # Deny by default for every API route except public submission and login.
        if request.path.startswith('/api/') and request.endpoint not in ('submit_form', 'login'):
            try:
                scheme, token = request.headers.get('Authorization', '').split(' ', 1)
                identity = signer.loads(token, max_age=3600)
                if scheme != 'Bearer' or identity != {'role': 'admin', 'credential': credential_version}:
                    raise ValueError('Invalid identity')
            except (ValueError, BadSignature):
                return jsonify(status='error', message='Please sign in to access the dashboard'), 401
        submission_id = (request.view_args or {}).get('submission_id')
        if submission_id and not ObjectId.is_valid(submission_id):
            return jsonify(status='error', message='Invalid submission ID'), 400
        if request.endpoint in ('submit_form', 'update_submission'):
            data = request.get_json(silent=True)
            if not isinstance(data, dict) or not data:
                return jsonify(status='error', message='A JSON object is required'), 400
            for field, value in data.items():
                if field == 'interests':
                    if not isinstance(value, dict) or any(type(v) is not bool for v in value.values()):
                        return jsonify(status='error', message='Invalid interests'), 400
                elif not isinstance(value, str) or len(value) > (4000 if field == 'prayerRequest' else 2000):
                    return jsonify(status='error', message='Invalid form field'), 400
            for field in ('surname', 'firstName', 'dateOfSubmission'):
                if not data.get(field, '').strip():
                    return jsonify(status='error', message=f'Missing required field: {field}'), 400
            if data.get('attendeesStatus', '') not in ('', 'first-time', 'regular', '1st Time Guest', 'Regular Attender'):
                return jsonify(status='error', message='Invalid attendees status'), 400

    @app.after_request
    def secure_response(response):
        response.headers['Cache-Control'] = 'no-store, private'
        response.headers['X-Content-Type-Options'] = 'nosniff'
        response.headers['X-Frame-Options'] = 'DENY'
        response.headers['Referrer-Policy'] = 'no-referrer'
        if production:
            response.headers['Strict-Transport-Security'] = 'max-age=31536000'
        if request.method in ('POST', 'PUT', 'DELETE') and request.endpoint != 'login' and response.status_code < 300:
            try:
                cache.set('generation', secrets.token_hex(16), timeout=0)
            except Exception:
                app.logger.warning('Cache invalidation unavailable; reads expire within 15 seconds')
        return response

    @app.errorhandler(429)
    def too_many_requests(error):
        return jsonify(status='error', message='Too many requests. Please wait and try again.'), 429

    @app.errorhandler(413)
    def too_large(error):
        return jsonify(status='error', message='Request is too large'), 413

    @app.errorhandler(RedisError)
    @app.errorhandler(PyMongoError)
    def storage_unavailable(error):
        app.logger.error('Rate limit storage unavailable')
        return jsonify(status='error', message='Service temporarily unavailable'), 503


def cached_read(view):
    @wraps(view)
    def wrapped(*args, **kwargs):
        if request.method != 'GET':
            return view(*args, **kwargs)
        key = None
        try:
            generation = cache.get('generation')
            if generation is None:
                cache.add('generation', secrets.token_hex(16), timeout=0)
                generation = cache.get('generation')
            key = hashlib.sha256((str(generation) + request.full_path).encode()).hexdigest()
            data = cache.get(key)
            if data is not None:
                return jsonify(data)
        except Exception:
            key = None
        response = make_response(view(*args, **kwargs))
        if key and response.status_code == 200:
            try:
                cache.set(key, response.get_json(), timeout=15)
            except Exception:
                pass  # Caching is optional; rate limiting still fails closed.
        return response
    return wrapped
