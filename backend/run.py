#!/usr/bin/env python3
"""
UPC Deparo Church Backend API
Run this file to start the Flask development server
"""

import os
import sys
from app import app

if __name__ == '__main__':
    # Get port from environment or default to 5000
    port = int(os.environ.get('PORT', 5000))
    debug = os.environ.get('DEBUG', 'False').lower() == 'true'
    
    print("=" * 60)
    print("🏛️  UPC DEPARO CHURCH BACKEND API")
    print("=" * 60)
    print(f"🚀 Starting server on port {port}")
    print(f"🔧 Debug mode: {debug}")
    print(f"🌐 API Base URL: http://localhost:{port}")
    print(f"📊 Health Check: http://localhost:{port}/")
    print(f"📝 Submit Form: http://localhost:{port}/api/submit-form")
    print(f"📋 Get Submissions: http://localhost:{port}/api/submissions")
    print("=" * 60)
    
    try:
        app.run(
            host='0.0.0.0',
            port=port,
            debug=debug,
            use_reloader=debug
        )
    except KeyboardInterrupt:
        print("\n👋 Server stopped by user")
        sys.exit(0)
    except Exception as e:
        print(f"❌ Error starting server: {e}")
        sys.exit(1)
