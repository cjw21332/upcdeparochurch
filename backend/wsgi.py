"""
WSGI entry point for production deployment
"""
import os
from app import app
from dotenv import load_dotenv

# Load environment variables
load_dotenv()

# Set production environment
os.environ.setdefault('FLASK_ENV', 'production')

if __name__ == "__main__":
    app.run()