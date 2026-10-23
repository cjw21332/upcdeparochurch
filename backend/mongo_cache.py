"""Shared, expiring API cache stored separately from attendee records."""
from datetime import datetime, timedelta, timezone
import os

import certifi
from flask_caching.backends.base import BaseCache
from pymongo import MongoClient
from pymongo.errors import DuplicateKeyError


class MongoCache(BaseCache):
    def __init__(self, collection, default_timeout=15):
        super().__init__(default_timeout)
        self.collection = collection

    @classmethod
    def factory(cls, app, config, args, kwargs):
        client = MongoClient(os.environ['MONGODB_URI'], tls=True, tlsCAFile=certifi.where(),
                             serverSelectionTimeoutMS=5000, connectTimeoutMS=5000,
                             socketTimeoutMS=5000, waitQueueTimeoutMS=3000, maxPoolSize=10)
        collection = client[os.getenv('DATABASE_NAME', 'upc_deparo_church')]['api_response_cache']
        collection.create_index('expiresAt', expireAfterSeconds=0)
        return cls(collection, config['CACHE_DEFAULT_TIMEOUT'])

    def get(self, key):
        document = self.collection.find_one({'_id': 'upc-private:' + key, '$or': [
            {'expiresAt': None}, {'expiresAt': {'$gt': datetime.now(timezone.utc)}}]})
        return document['value'] if document else None

    def _entry(self, key, value, timeout):
        timeout = self.default_timeout if timeout is None else timeout
        return {'_id': 'upc-private:' + key, 'value': value,
                'expiresAt': datetime.now(timezone.utc) + timedelta(seconds=timeout) if timeout else None}

    def set(self, key, value, timeout=None):
        document = self._entry(key, value, timeout)
        self.collection.replace_one({'_id': document['_id']}, document, upsert=True)
        return True

    def add(self, key, value, timeout=None):
        document = self._entry(key, value, timeout)
        try:
            self.collection.replace_one({'_id': document['_id'],
                                         'expiresAt': {'$lte': datetime.now(timezone.utc)}},
                                        document, upsert=True)
            return True
        except DuplicateKeyError:
            return False

    def delete(self, key):
        return self.collection.delete_one({'_id': 'upc-private:' + key}).deleted_count > 0

    def clear(self):
        self.collection.delete_many({'_id': {'$regex': '^upc-private:'}})
        return True
