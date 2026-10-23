"""HTTP regressions; database IO is mocked, authentication and limits are real."""
import os
import unittest
from unittest.mock import Mock, patch

os.environ['APP_ENV'] = 'test'
os.environ['SECRET_KEY'] = 'test-secret-key-at-least-32-characters'
os.environ['MONGODB_URI'] = 'mongodb://localhost:27017'
os.environ.pop('REDIS_URL', None)
from werkzeug.security import generate_password_hash
os.environ['ADMIN_PASSWORD_HASH'] = generate_password_hash('test-admin-password')

with patch('pymongo.mongo_client.MongoClient'):
    import app as backend


class ApiSecurityTests(unittest.TestCase):
    def setUp(self):
        self.client = backend.app.test_client()
        self.collection = Mock()
        self.collection.count_documents.return_value = 2
        self.collection.aggregate.return_value = []
        self.collection.insert_one.return_value.inserted_id = 'test-id'
        self.patch = patch.object(backend, 'submissions_collection', self.collection)
        self.patch.start()
        if hasattr(backend, 'limiter'):
            backend.limiter.reset()
            backend.cache.clear()

    def tearDown(self):
        self.patch.stop()

    def login(self):
        result = self.client.post('/api/auth/login', json={'password': 'test-admin-password'})
        self.assertEqual(result.status_code, 200)
        return {'Authorization': 'Bearer ' + result.json['data']['token']}

    def test_every_admin_route_requires_server_authentication(self):
        for method, url in [('get', '/api/submissions'), ('get', '/api/stats'),
                            ('get', '/api/submissions/507f1f77bcf86cd799439011'),
                            ('put', '/api/submissions/507f1f77bcf86cd799439011'),
                            ('delete', '/api/submissions/507f1f77bcf86cd799439011'),
                            ('delete', '/api/submissions/batch-delete')]:
            with self.subTest(method=method, url=url):
                self.assertEqual(getattr(self.client, method)(url).status_code, 401)
        self.collection.aggregate.assert_not_called()
        self.collection.update_one.assert_not_called()
        self.collection.update_many.assert_not_called()

    def test_login_rejects_bad_password_and_throttles_attempts(self):
        for _ in range(5):
            result = self.client.post('/api/auth/login', json={'password': 'wrong'})
            self.assertEqual(result.status_code, 401)
        result = self.client.post('/api/auth/login', json={'password': 'test-admin-password'})
        self.assertEqual(result.status_code, 429)
        self.assertIn('Retry-After', result.headers)

    def test_tampered_and_expired_tokens_are_rejected(self):
        headers = self.login()
        headers['Authorization'] += 'tampered'
        self.assertEqual(self.client.get('/api/stats', headers=headers).status_code, 401)
        headers = self.login()
        with patch('itsdangerous.timed.time.time', return_value=9999999999):
            self.assertEqual(self.client.get('/api/stats', headers=headers).status_code, 401)

    def test_authorized_reads_cache_and_public_writes_invalidate(self):
        headers = self.login()
        for _ in range(2):
            result = self.client.get('/api/submissions', headers=headers)
            self.assertEqual(result.status_code, 200)
            self.assertIn('no-store', result.headers['Cache-Control'])
        self.assertEqual(self.collection.aggregate.call_count, 1)
        result = self.client.post('/api/submit-form', json={
            'surname': 'Guest', 'firstName': 'Test', 'dateOfSubmission': '10/23/2026',
            'attendeesStatus': 'first-time', 'interests': {}})
        self.assertEqual(result.status_code, 201)
        self.client.get('/api/submissions', headers=headers)
        self.assertEqual(self.collection.aggregate.call_count, 2)
        self.assertEqual(self.client.get('/api/submissions').status_code, 401)

    def test_malformed_inputs_rejected_before_database_access(self):
        headers = self.login()
        for query in ('limit=0', 'page=-1', 'page=no', 'limit=10001', 'attendeesStatus=unknown'):
            self.assertEqual(self.client.get('/api/submissions?' + query, headers=headers).status_code, 400)
        self.assertEqual(self.client.get('/api/submissions/bad-id', headers=headers).status_code, 400)
        for body in ([], {'surname': {'$ne': None}}, {'surname': 'X' * 3000}):
            self.assertEqual(self.client.post('/api/submit-form', json=body).status_code, 400)
        self.collection.aggregate.assert_not_called()
        self.collection.insert_one.assert_not_called()

    def test_public_form_is_rate_limited(self):
        data = {'surname': 'Guest', 'firstName': 'Test', 'dateOfSubmission': '10/23/2026'}
        for _ in range(10):
            self.assertEqual(self.client.post('/api/submit-form', json=data).status_code, 201)
        self.assertEqual(self.client.post('/api/submit-form', json=data).status_code, 429)
        self.assertEqual(self.collection.insert_one.call_count, 10)

    def test_preflight_security_headers_and_no_error_details(self):
        result = self.client.options('/api/submissions', headers={
            'Origin': 'http://localhost:5173', 'Access-Control-Request-Method': 'GET',
            'Access-Control-Request-Headers': 'authorization'})
        self.assertEqual(result.status_code, 200)
        self.assertEqual(result.headers['Access-Control-Allow-Origin'], 'http://localhost:5173')
        self.assertEqual(result.headers['X-Content-Type-Options'], 'nosniff')
        headers = self.login()
        self.collection.aggregate.side_effect = RuntimeError('private database details')
        result = self.client.get('/api/submissions', headers=headers)
        self.assertEqual(result.status_code, 500)
        self.assertNotIn('private database details', result.get_data(as_text=True))

    def test_production_requires_shared_secrets_and_storage(self):
        from flask import Flask
        from security import init_security
        with patch.dict(os.environ, {'APP_ENV': 'production', 'SECRET_KEY': '', 'REDIS_URL': ''}):
            with self.assertRaises(RuntimeError):
                init_security(Flask('missing-config'))

    def test_production_can_use_existing_mongodb_for_shared_state(self):
        from flask import Flask
        from security import init_security
        app = Flask('mongo-production-config')
        with patch.dict(os.environ, {'APP_ENV': 'production'}), \
                patch('security.cache.init_app'), patch('security.limiter.init_app'):
            init_security(app)
        self.assertEqual(app.config['CACHE_TYPE'], 'mongo_cache.MongoCache')
        self.assertEqual(app.config['RATELIMIT_STORAGE_URI'], 'mongodb://localhost:27017')
        self.assertEqual(app.config['RATELIMIT_STORAGE_OPTIONS']['counter_collection_name'], 'api_rate_limits')

    def test_render_proxy_chain_ignores_spoofed_prefix_and_preserves_https(self):
        from flask import Flask, request, jsonify
        from security import init_security
        app = Flask('render-proxy-config')
        with patch.dict(os.environ, {'APP_ENV': 'test', 'TRUSTED_PROXY_HOPS': '3'}), \
                patch('security.cache.init_app'), patch('security.limiter.init_app'):
            init_security(app)
        app.add_url_rule('/probe', view_func=lambda: jsonify(ip=request.remote_addr, secure=request.is_secure))
        for prefix in ('', '203.0.113.9, ', '203.0.113.9, 203.0.113.8, '):
            result = app.test_client().get('/probe', headers={
                'X-Forwarded-For': prefix + '198.51.100.1, 172.71.87.154, 10.27.84.220',
                'X-Forwarded-Proto': 'https'}, environ_overrides={'REMOTE_ADDR': '10.27.84.220'})
            self.assertEqual(result.json, {'ip': '198.51.100.1', 'secure': True})

    def test_bulk_delete_only_targets_valid_selected_ids(self):
        headers = self.login()
        for body in ({}, {'ids': []}, {'ids': ['bad-id']}, {'ids': ['507f1f77bcf86cd799439011'] * 1001}):
            self.assertEqual(self.client.delete('/api/submissions/batch-delete', headers=headers, json=body).status_code, 400)
        self.collection.update_many.assert_not_called()
        self.collection.update_many.return_value.modified_count = 1
        result = self.client.delete('/api/submissions/batch-delete', headers=headers,
                                    json={'ids': ['507f1f77bcf86cd799439011']})
        self.assertEqual(result.status_code, 200)
        self.assertEqual(result.json['deleted_count'], 1)
        query = self.collection.update_many.call_args.args[0]
        self.assertEqual(query['status'], 'active')
        self.assertEqual([str(value) for value in query['_id']['$in']], ['507f1f77bcf86cd799439011'])


if __name__ == '__main__':
    unittest.main()
