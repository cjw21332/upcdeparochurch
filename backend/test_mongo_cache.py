from datetime import datetime, timezone
import unittest
from unittest.mock import Mock
from pymongo.errors import DuplicateKeyError
from mongo_cache import MongoCache


class MongoCacheTests(unittest.TestCase):
    def setUp(self):
        self.collection = Mock()
        self.cache = MongoCache(self.collection)

    def test_reads_require_an_unexpired_value(self):
        self.collection.find_one.return_value = {'value': {'data': []}}
        self.assertEqual(self.cache.get('query'), {'data': []})
        query = self.collection.find_one.call_args.args[0]
        self.assertEqual(query['_id'], 'upc-private:query')
        self.assertEqual(query['$or'][0], {'expiresAt': None})
        self.assertLess(abs((datetime.now(timezone.utc) - query['$or'][1]['expiresAt']['$gt']).total_seconds()), 1)
        self.collection.find_one.return_value = None
        self.assertIsNone(self.cache.get('query'))

    def test_response_ttl_and_persistent_generation(self):
        self.cache.set('query', {'data': []})
        document = self.collection.replace_one.call_args.args[1]
        self.assertAlmostEqual((document['expiresAt'] - datetime.now(timezone.utc)).total_seconds(), 15, delta=1)
        self.cache.set('generation', 'new-generation', timeout=0)
        self.assertIsNone(self.collection.replace_one.call_args.args[1]['expiresAt'])

    def test_add_cannot_overwrite_another_workers_active_namespace(self):
        self.collection.replace_one.side_effect = DuplicateKeyError('already exists')
        self.assertFalse(self.cache.add('generation', 'different', timeout=0))
        query = self.collection.replace_one.call_args.args[0]
        self.assertEqual(query['_id'], 'upc-private:generation')
        self.assertIn('$lte', query['expiresAt'])

    def test_clear_only_removes_this_apps_cache_namespace(self):
        self.cache.clear()
        self.collection.delete_many.assert_called_once_with({'_id': {'$regex': '^upc-private:'}})


if __name__ == '__main__':
    unittest.main()
