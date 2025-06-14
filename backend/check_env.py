#!/usr/bin/env python3
"""
Environment variables checker
"""

import os
from dotenv import load_dotenv

def check_environment():
    print("🔍 Environment Variables Checker")
    print("=" * 40)
    
    # Check if .env file exists
    env_file = '.env'
    if os.path.exists(env_file):
        print(f"✅ .env file found: {os.path.abspath(env_file)}")
        
        # Read .env file content
        with open(env_file, 'r') as f:
            content = f.read()
            print(f"📄 .env file content ({len(content)} characters):")
            print("-" * 30)
            # Mask sensitive data
            masked_content = content.replace('1flMCvCshwfRLv8F', '***PASSWORD***')
            print(masked_content)
            print("-" * 30)
    else:
        print(f"❌ .env file not found: {os.path.abspath(env_file)}")
        return False
    
    # Load environment variables
    print("\n🔄 Loading environment variables...")
    load_dotenv()
    
    # Check required variables
    required_vars = [
        'MONGODB_URI',
        'DATABASE_NAME',
        'FLASK_ENV',
        'FLASK_SECRET_KEY',
        'CORS_ORIGINS'
    ]
    
    print("\n📋 Environment Variables Status:")
    all_good = True
    
    for var in required_vars:
        value = os.environ.get(var)
        if value:
            if 'PASSWORD' in var or 'SECRET' in var or 'URI' in var:
                display_value = '***HIDDEN***'
            else:
                display_value = value
            print(f"✅ {var}: {display_value}")
        else:
            print(f"❌ {var}: Not set")
            all_good = False
    
    return all_good

if __name__ == "__main__":
    if check_environment():
        print("\n🎉 All environment variables are properly configured!")
    else:
        print("\n❌ Some environment variables are missing!")
        print("💡 Please check your .env file")