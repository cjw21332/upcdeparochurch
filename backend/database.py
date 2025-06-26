from pymongo.mongo_client import MongoClient
from pymongo.server_api import ServerApi
from config import Config
import logging

# Set up logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

class Database:
    _instance = None
    _client = None
    _db = None
    
    def __new__(cls):
        if cls._instance is None:
            cls._instance = super(Database, cls).__new__(cls)
        return cls._instance
    
    def __init__(self):
        if self._client is None:
            self.connect()
    
    def connect(self):
        """Connect to MongoDB Atlas"""
        try:
            self._client = MongoClient(Config.MONGODB_URI, server_api=ServerApi('1'))
            self._db = self._client[Config.DATABASE_NAME]
            
            # Test the connection
            self._client.admin.command('ping')
            logger.info("✅ Successfully connected to MongoDB Atlas!")
            
        except Exception as e:
            logger.error(f"❌ Error connecting to MongoDB: {e}")
            raise e
    
    def get_client(self):
        """Get MongoDB client"""
        return self._client
    
    def get_database(self):
        """Get database instance"""
        return self._db
    
    def get_collection(self, collection_name):
        """Get collection instance"""
        return self._db[collection_name]
    
    def close_connection(self):
        """Close MongoDB connection"""
        if self._client:
            self._client.close()
            logger.info("MongoDB connection closed")

# Create database instance
db_instance = Database()

def get_db():
    """Get database instance"""
    return db_instance.get_database()

def get_collection(collection_name):
    """Get collection instance"""
    return db_instance.get_collection(collection_name)