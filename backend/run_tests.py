#!/usr/bin/env python3
"""
Complete test suite for UPC Deparo Church Backend
This script runs all tests to ensure everything is working
"""

import os
import sys
import subprocess
from dotenv import load_dotenv

def run_command(command, description):
    """Run a command and return success status"""
    print(f"\n🔄 {description}")
    print("-" * 50)
    
    try:
        result = subprocess.run(command, shell=True, capture_output=True, text=True)
        
        if result.returncode == 0:
            print(f"✅ {description} - SUCCESS")
            if result.stdout:
                print(result.stdout)
            return True
        else:
            print(f"❌ {description} - FAILED")
            if result.stderr:
                print("Error output:")
                print(result.stderr)
            if result.stdout:
                print("Standard output:")
                print(result.stdout)
            return False
            
    except Exception as e:
        print(f"❌ {description} - ERROR: {e}")
        return False

def main():
    """Run all tests"""
    print("🧪 UPC Deparo Church Backend - Complete Test Suite")
    print("=" * 60)
    
    # Change to backend directory
    backend_dir = os.path.dirname(os.path.abspath(__file__))
    os.chdir(backend_dir)
    print(f"📁 Working directory: {backend_dir}")
    
    # Load environment variables
    load_dotenv()
    
    # Test results
    tests = []
    
    # 1. Environment Variables Check
    tests.append(run_command("python check_env.py", "Environment Variables Check"))
    
    # 2. Database Connection Test
    tests.append(run_command("python test_connection.py", "MongoDB Atlas Connection Test"))
    
    # 3. Database Module Test
    tests.append(run_command("python db.py", "Database Module Test"))
    
    # 4. Flask Application Test
    tests.append(run_command("python test_flask.py", "Flask Application Test"))
    
    # Summary
    print("\n" + "=" * 60)
    print("📊 TEST SUMMARY")
    print("=" * 60)
    
    passed = sum(tests)
    total = len(tests)
    
    test_names = [
        "Environment Variables Check",
        "MongoDB Atlas Connection Test", 
        "Database Module Test",
        "Flask Application Test"
    ]
    
    for i, (test_name, result) in enumerate(zip(test_names, tests)):
        status = "✅ PASSED" if result else "❌ FAILED"
        print(f"{i+1}. {test_name}: {status}")
    
    print(f"\n📈 Results: {passed}/{total} tests passed")
    
    if passed == total:
        print("\n🎉 ALL TESTS PASSED! Your backend is ready to go!")
        print("\n🚀 To start the server, run:")
        print("   python app.py")
        return True
    else:
        print(f"\n❌ {total - passed} test(s) failed. Please fix the issues above.")
        return False

if __name__ == "__main__":
    success = main()
    sys.exit(0 if success else 1)