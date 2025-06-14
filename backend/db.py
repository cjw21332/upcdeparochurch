import pymongo
from pymongo import MongoClient
from pymongo.server_api import ServerApi
from pymongo.errors import ConnectionFailure, ServerSelectionTimeoutError
import os
import logging
from datetime import datetime, timedelta
from urllib.parse import quote_plus
from dotenv import load_dotenv

# Load environment variables from .env file
load_dotenv()

logger = logging.getLogger(__name__)

# MongoDB Atlas configuration
MONGODB_URI = os.environ.get('MONGODB_URI')
DATABASE_NAME = os.environ.get('DATABASE_NAME', 'upc_deparo_church')

# Debug: Print environment variables (remove in production)
print(f"🔍 Debug - MONGODB_URI exists: {'Yes' if MONGODB_URI else 'No'}")
print(f"🔍 Debug - DATABASE_NAME: {DATABASE_NAME}")

# Global database connection
_db_connection = None
_client = None

def get_db_connection():
    """Get MongoDB Atlas database connection with robust error handling"""
    global _db_connection, _client
    
    if _db_connection is None:
        try:
            if not MONGODB_URI:
                logger.error("❌ MONGODB_URI environment variable is not set")
                print("❌ MONGODB_URI environment variable is not set")
                print("💡 Please check your .env file in the backend directory")
                return None
                
            logger.info("🔗 Attempting to connect to MongoDB Atlas...")
            print("🔗 Attempting to connect to MongoDB Atlas...")
            
            # Create MongoDB client with Atlas-optimized settings
            _client = MongoClient(
                MONGODB_URI,
                server_api=ServerApi('1'),
                serverSelectionTimeoutMS=10000,  # 10 second timeout
                connectTimeoutMS=20000,          # 20 second connection timeout
                socketTimeoutMS=30000,           # 30 second socket timeout
                maxPoolSize=50,                  # Maximum number of connections
                minPoolSize=5,                   # Minimum number of connections
                retryWrites=True,
                retryReads=True,
                maxIdleTimeMS=30000,            # Close connections after 30 seconds of inactivity
                heartbeatFrequencyMS=10000,     # Heartbeat every 10 seconds
            )
            
            # Test the connection with ping
            _client.admin.command('ping')
            
            # Get database
            _db_connection = _client[DATABASE_NAME]
            
            # Create indexes for better performance
            create_indexes(_db_connection)
            
            logger.info(f"✅ Successfully connected to MongoDB Atlas: {DATABASE_NAME}")
            print(f"✅ Successfully connected to MongoDB Atlas: {DATABASE_NAME}")
            
        except (ConnectionFailure, ServerSelectionTimeoutError) as e:
            logger.error(f"❌ Failed to connect to MongoDB Atlas: {str(e)}")
            print(f"❌ Failed to connect to MongoDB Atlas: {str(e)}")
            print("Please check your connection string and network connectivity")
            _db_connection = None
            _client = None
                
        except Exception as e:
            logger.error(f"❌ Unexpected error connecting to MongoDB Atlas: {str(e)}")
            print(f"❌ Unexpected error connecting to MongoDB Atlas: {str(e)}")
            _db_connection = None
            _client = None
    
    return _db_connection

def create_indexes(db):
    """Create database indexes for better performance"""
    try:
        # Create indexes on invitations collection
        invitations_collection = db.invitations
        
        # Compound index for email and created_at
        invitations_collection.create_index([
            ("email", 1),
            ("created_at", -1)
        ])
        
        # Index on created_at for sorting (descending for recent first)
        invitations_collection.create_index([("created_at", -1)])
        
        # Index on visitor type for filtering
        invitations_collection.create_index("visitorType")
        
        # Index on status for filtering
        invitations_collection.create_index("status")
        
        # Text index for search functionality
        invitations_collection.create_index([
            ("name", "text"),
            ("email", "text"),
            ("prayerRequest", "text")
        ])
        
        logger.info("✅ Database indexes created successfully")
        print("✅ Database indexes created successfully")
        
    except Exception as e:
        logger.error(f"❌ Error creating indexes: {str(e)}")
        print(f"❌ Error creating indexes: {str(e)}")

def save_invitation(invitation_data):
    """Save invitation to MongoDB Atlas with enhanced error handling"""
    try:
        db = get_db_connection()
        if db is None:
            logger.error("❌ No database connection available")
            return False
        
        logger.info(f"💾 Attempting to save invitation: {invitation_data.get('name', 'Unknown')}")
        
        # Add additional metadata
        invitation_data.update({
            'created_at': datetime.utcnow(),
            'updated_at': datetime.utcnow(),
            'status': 'new',
            'source': 'web_form'
        })
        
        # Insert the invitation
        result = db.invitations.insert_one(invitation_data)
        
        if result.inserted_id:
            logger.info(f"✅ Invitation saved with ID: {result.inserted_id}")
            return True
        else:
            logger.error("❌ Failed to insert invitation - no ID returned")
            return False
            
    except Exception as e:
        logger.error(f"❌ Error saving invitation: {str(e)}", exc_info=True)
        return False

def get_invitations(limit=100, skip=0, filter_criteria=None):
    """Get invitations from MongoDB Atlas with pagination and filtering"""
    try:
        db = get_db_connection()
        if db is None:
            logger.error("❌ No database connection available")
            return None
        
        query = filter_criteria or {}
        
        invitations = list(
            db.invitations
            .find(query)
            .sort('created_at', -1)
            .skip(skip)
            .limit(limit)
        )
        
        logger.info(f"📋 Retrieved {len(invitations)} invitations")
        return invitations
        
    except Exception as e:
        logger.error(f"❌ Error fetching invitations: {str(e)}")
        return None

def get_invitation_stats():
    """Get comprehensive invitation statistics"""
    try:
        db = get_db_connection()
        if db is None:
            return None
        
        # Get current date for time-based statistics
        now = datetime.utcnow()
        today = now.replace(hour=0, minute=0, second=0, microsecond=0)
        week_ago = now - timedelta(days=7)
        month_ago = now - timedelta(days=30)
        
        stats = {
            'total_invitations': db.invitations.count_documents({}),
            'today_count': db.invitations.count_documents({
                'created_at': {'$gte': today}
            }),
            'week_count': db.invitations.count_documents({
                'created_at': {'$gte': week_ago}
            }),
            'month_count': db.invitations.count_documents({
                'created_at': {'$gte': month_ago}
            }),
            'by_visitor_type': {},
            'by_status': {}
        }
        
        # Count by visitor type
        visitor_type_pipeline = [
            {'$group': {'_id': '$visitorType', 'count': {'$sum': 1}}}
        ]
        
        for result in db.invitations.aggregate(visitor_type_pipeline):
            stats['by_visitor_type'][result['_id']] = result['count']
        
        # Count by status
        status_pipeline = [
            {'$group': {'_id': '$status', 'count': {'$sum': 1}}}
        ]
        
        for result in db.invitations.aggregate(status_pipeline):
            stats['by_status'][result['_id']] = result['count']
        
        return stats
        
    except Exception as e:
        logger.error(f"❌ Error getting stats: {str(e)}")
        return None

def test_connection():
    """Test MongoDB Atlas connection with detailed feedback"""
    try:
        print("🧪 Testing MongoDB Atlas connection...")
        logger.info("🧪 Testing MongoDB Atlas connection...")
        
        # Check if environment variables are loaded
        if not MONGODB_URI:
            print("❌ MONGODB_URI environment variable is not set")
            print("💡 Please check your .env file in the backend directory")
            print("💡 Make sure the .env file contains:")
            print("   MONGODB_URI=mongodb+srv://waletcharlesjames3:1flMCvCshwfRLv8F@cluster0.iwir26l.mongodb.net/?retryWrites=true&w=majority&appName=Cluster0")
            return False
        
        print(f"🔗 Using connection string: {MONGODB_URI[:50]}...")
        
        db = get_db_connection()
        if db is not None:
            # Try to perform operations
            print("🔍 Testing database operations...")
            db.test_collection.find_one()
            
            # Test write operation
            test_doc = {
                'test': True,
                'timestamp': datetime.utcnow(),
                'message': 'Connection test successful'
            }
            result = db.test_collection.insert_one(test_doc)
            print(f"✅ Test document inserted with ID: {result.inserted_id}")
            
            # Clean up test document
            db.test_collection.delete_one({'_id': result.inserted_id})
            print("🧹 Test document cleaned up")
            
            logger.info("✅ MongoDB Atlas connection test successful!")
            print("✅ MongoDB Atlas connection test successful!")
            return True
        
        logger.error("❌ MongoDB Atlas connection test failed!")
        print("❌ MongoDB Atlas connection test failed!")
        return False
        
    except Exception as e:
        logger.error(f"❌ Connection test failed: {str(e)}")
        print(f"❌ Connection test failed: {str(e)}")
        return False

def close_connection():
    """Close MongoDB connection gracefully"""
    global _client, _db_connection
    
    try:
        if _client:
            _client.close()
            logger.info("🔒 MongoDB connection closed")
            print("🔒 MongoDB connection closed")
    except Exception as e:
        logger.error(f"❌ Error closing connection: {str(e)}")
        print(f"❌ Error closing connection: {str(e)}")
    finally:
        _client = None
        _db_connection = None

# Test database connection on module import
if __name__ == "__main__":
    print("🍃 MongoDB Atlas Connection Test")
    print("=" * 40)
    
    # Check if .env file exists
    env_file_path = os.path.join(os.path.dirname(__file__), '.env')
    if os.path.exists(env_file_path):
        print(f"✅ .env file found at: {env_file_path}")
    else:
        print(f"❌ .env file not found at: {env_file_path}")
        print("💡 Please create a .env file with your MongoDB Atlas connection string")
    
    if test_connection():
        print("\n🎉 MongoDB Atlas connection successful!")
        db = get_db_connection()
        if db is not None:
            print(f"📊 Database: {DATABASE_NAME}")
            try:
                collections = db.list_collection_names()
                print(f"📁 Collections: {collections}")
                
                # Show some stats
                stats = get_invitation_stats()
                if stats:
                    print(f"📈 Total invitations: {stats['total_invitations']}")
                    print(f"📅 This month: {stats['month_count']}")
                    
            except Exception as e:
                print(f"⚠️  Could not retrieve database info: {e}")
    else:
        print("\n❌ MongoDB Atlas connection failed!")
        print("\n🔧 Troubleshooting steps:")
        print("1. Check if .env file exists in backend directory")
        print("2. Verify MONGODB_URI in .env file")
        print("3. Check internet connection")
        print("4. Verify MongoDB Atlas cluster is running")
        print("5. Check if IP address is whitelisted in MongoDB Atlas")