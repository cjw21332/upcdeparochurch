#!/usr/bin/env python3
"""
Standalone MongoDB Atlas connection test script
This script helps debug connection issues
"""

import os
import sys
from dotenv import load_dotenv
from pymongo import MongoClient
from pymongo.server_api import ServerApi
from pymongo.errors import ConnectionFailure, ServerSelectionTimeoutError
from datetime import datetime

def main():
    print("🧪 MongoDB Atlas Connection Debugger")
    print("=" * 50)
    
    # Load environment variables
    load_dotenv()
    
    # Get environment variables
    mongodb_uri = os.environ.get('MONGODB_URI')
    database_name = os.environ.get('DATABASE_NAME', 'upc_deparo_church')
    
    print(f"📁 Current directory: {os.getcwd()}")
    print(f"📄 .env file exists: {os.path.exists('.env')}")
    print(f"🔗 MONGODB_URI loaded: {'Yes' if mongodb_uri else 'No'}")
    print(f"🗄️  Database name: {database_name}")
    
    if not mongodb_uri:
        print("\n❌ MONGODB_URI not found!")
        print("💡 Please check your .env file contains:")
        print("   MONGODB_URI=mongodb+srv://waletcharlesjames3:1flMCvCshwfRLv8F@cluster0.iwir26l.mongodb.net/?retryWrites=true&w=majority&appName=Cluster0")
        return False
    
    # Mask password in URI for display
    display_uri = mongodb_uri.replace('1flMCvCshwfRLv8F', '***PASSWORD***')
    print(f"🔗 Connection URI: {display_uri}")
    
    try:
        print("\n🔄 Attempting to connect...")
        
        # Create client
        client = MongoClient(
            mongodb_uri,
            server_api=ServerApi('1'),
            serverSelectionTimeoutMS=10000,
            connectTimeoutMS=20000,
            socketTimeoutMS=30000
        )
        
        # Test connection
        print("📡 Pinging MongoDB Atlas...")
        client.admin.command('ping')
        print("✅ Ping successful!")
        
        # Get database
        db = client[database_name]
        print(f"🗄️  Connected to database: {database_name}")
        
        # List collections
        collections = db.list_collection_names()
        print(f"📁 Collections: {collections}")
        
        # Test write operation
        print("✍️  Testing write operation...")
        test_collection = db.connection_test
        test_doc = {
            'test': True,
            'timestamp': datetime.utcnow(),
            'message': 'Connection test successful'
        }
        
        result = test_collection.insert_one(test_doc)
        print(f"✅ Document inserted with ID: {result.inserted_id}")
        
        # Test read operation
        print("📖 Testing read operation...")
        retrieved_doc = test_collection.find_one({'_id': result.inserted_id})
        print(f"✅ Document retrieved: {retrieved_doc['message']}")
        
        # Clean up
        test_collection.delete_one({'_id': result.inserted_id})
        print("🧹 Test document cleaned up")
        
        # Close connection
        client.close()
        print("🔒 Connection closed")
        
        print("\n🎉 All tests passed! MongoDB Atlas connection is working perfectly!")
        return True
        
    except ConnectionFailure as e:
        print(f"\n❌ Connection failed: {e}")
        print("💡 Possible causes:")
        print("   - Network connectivity issues")
        print("   - Incorrect connection string")
        print("   - MongoDB Atlas cluster is paused")
        print("   - IP address not whitelisted")
        return False
        
    except ServerSelectionTimeoutError as e:
        print(f"\n❌ Server selection timeout: {e}")
        print("💡 Possible causes:")
        print("   - Network firewall blocking connection")
        print("   - MongoDB Atlas cluster is down")
        print("   - DNS resolution issues")
        return False
        
    except Exception as e:
        print(f"\n❌ Unexpected error: {e}")
        print(f"Error type: {type(e).__name__}")
        return False

if __name__ == "__main__":
    success = main()
    sys.exit(0 if success else 1)