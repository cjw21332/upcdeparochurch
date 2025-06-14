#!/usr/bin/env python3
"""
Flask application test script
This script tests the Flask application startup and endpoints
"""

import os
import sys
import requests
import time
import subprocess
from dotenv import load_dotenv

# Load environment variables
load_dotenv()

def test_flask_app():
    """Test Flask application"""
    print("🧪 Flask Application Test")
    print("=" * 40)
    
    # Check if we can import the app
    try:
        from app import app
        print("✅ Flask app imported successfully")
    except Exception as e:
        print(f"❌ Failed to import Flask app: {e}")
        return False
    
    # Test app configuration
    print(f"📋 App configuration:")
    print(f"   - Secret Key: {'Set' if app.secret_key else 'Not Set'}")
    print(f"   - Debug Mode: {app.debug}")
    
    # Test database connection
    try:
        from db import test_connection
        if test_connection():
            print("✅ Database connection test passed")
        else:
            print("❌ Database connection test failed")
            return False
    except Exception as e:
        print(f"❌ Database test error: {e}")
        return False
    
    return True

def test_endpoints():
    """Test Flask endpoints"""
    print("\n🌐 Testing Flask Endpoints")
    print("=" * 40)
    
    base_url = "http://localhost:5000"
    
    # Test health endpoint
    try:
        response = requests.get(f"{base_url}/api/health", timeout=10)
        if response.status_code == 200:
            print("✅ Health endpoint working")
            data = response.json()
            print(f"   - Status: {data.get('status')}")
            print(f"   - Database: {data.get('database')}")
        else:
            print(f"❌ Health endpoint failed: {response.status_code}")
    except Exception as e:
        print(f"❌ Health endpoint error: {e}")
    
    # Test invite endpoint with sample data
    try:
        sample_data = {
            "name": "Test User",
            "phone": "0917-123-4567",
            "email": "test@example.com",
            "address": "Test Address",
            "visitorType": "1st Time Guest",
            "infoInterests": ["Becoming a Christian"],
            "prayerRequest": "Test prayer request"
        }
        
        response = requests.post(
            f"{base_url}/api/invite",
            json=sample_data,
            timeout=10
        )
        
        if response.status_code == 201:
            print("✅ Invite endpoint working")
            data = response.json()
            print(f"   - Success: {data.get('success')}")
            print(f"   - Message: {data.get('message')}")
        else:
            print(f"❌ Invite endpoint failed: {response.status_code}")
            print(f"   - Response: {response.text}")
    except Exception as e:
        print(f"❌ Invite endpoint error: {e}")

if __name__ == "__main__":
    print("🚀 Starting Flask Application Tests")
    print("=" * 50)
    
    # Test Flask app
    if test_flask_app():
        print("\n✅ Flask application tests passed!")
        
        # Ask if user wants to test endpoints
        test_live = input("\n🤔 Do you want to test live endpoints? (y/n): ").lower().strip()
        
        if test_live == 'y':
            print("\n🔄 Starting Flask server for endpoint testing...")
            print("💡 Make sure to run 'python app.py' in another terminal first")
            
            # Wait a moment for server to start
            time.sleep(2)
            
            # Test endpoints
            test_endpoints()
        
        print("\n🎉 All tests completed!")
    else:
        print("\n❌ Flask application tests failed!")
        sys.exit(1)