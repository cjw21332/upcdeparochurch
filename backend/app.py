from flask import Flask, request, jsonify
from flask_cors import CORS
from datetime import datetime
import os
import logging
import re
from db import get_db_connection, save_invitation, get_invitations, get_invitation_stats, test_connection, close_connection
import atexit
from dotenv import load_dotenv

# Load environment variables
load_dotenv()

app = Flask(__name__)

# Configure CORS with environment-based origins
cors_origins = os.environ.get('CORS_ORIGINS', 'http://localhost:5173,http://127.0.0.1:5173').split(',')
CORS(app, 
     origins=cors_origins,
     methods=['GET', 'POST', 'OPTIONS'],
     allow_headers=['Content-Type', 'Authorization'],
     supports_credentials=True)

# Configure logging with more detailed format
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - [%(filename)s:%(lineno)d] - %(message)s',
    handlers=[
        logging.StreamHandler(),
        logging.FileHandler('app.log') if os.environ.get('FLASK_ENV') == 'production' else logging.StreamHandler()
    ]
)
logger = logging.getLogger(__name__)

# Set Flask secret key
app.secret_key = os.environ.get('FLASK_SECRET_KEY', 'dev-secret-key-change-in-production')

# Debug: Print environment variables (remove in production)
print(f"🔍 Debug - MONGODB_URI exists: {'Yes' if os.environ.get('MONGODB_URI') else 'No'}")
print(f"🔍 Debug - DATABASE_NAME: {os.environ.get('DATABASE_NAME', 'upc_deparo_church')}")
print(f"🔍 Debug - FLASK_ENV: {os.environ.get('FLASK_ENV', 'development')}")
print(f"🔍 Debug - CORS_ORIGINS: {cors_origins}")

# Initialize database connection on startup
def initialize_database():
    """Initialize database connection and test it"""
    logger.info("🚀 Initializing UPC Deparo Church Backend...")
    
    # Test database connection on startup
    if test_connection():
        logger.info("✅ Database connection verified on startup")
        return True
    else:
        logger.error("❌ Database connection failed on startup")
        return False

# Initialize database when the module is loaded
initialize_database()

@app.route('/api/invite', methods=['POST', 'OPTIONS'])
def submit_invitation():
    """Submit a new church invitation form with enhanced validation"""
    # Handle preflight OPTIONS request
    if request.method == 'OPTIONS':
        return jsonify({'status': 'ok'}), 200
    
    try:
        logger.info("📝 Received invitation submission request")
        
        # Get JSON data from request
        data = request.get_json()
        
        if not data:
            logger.error("❌ No JSON data received")
            return jsonify({
                'success': False,
                'message': 'No data received. Please check your request.',
                'error_code': 'NO_DATA'
            }), 400
        
        logger.info(f"📋 Received data from: {data.get('name', 'Unknown')} ({data.get('email', 'No email')})")
        
        # Validate required fields
        required_fields = ['name', 'phone', 'email', 'visitorType']
        missing_fields = []
        
        for field in required_fields:
            if not data.get(field) or not str(data.get(field)).strip():
                missing_fields.append(field)
        
        if missing_fields:
            logger.warning(f"⚠️  Missing required fields: {missing_fields}")
            return jsonify({
                'success': False,
                'message': f'Required fields missing: {", ".join(missing_fields)}',
                'error_code': 'MISSING_FIELDS',
                'missing_fields': missing_fields
            }), 400
        
        # Enhanced email validation
        email_pattern = r'^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$'
        if not re.match(email_pattern, data['email'], re.IGNORECASE):
            logger.warning(f"⚠️  Invalid email format: {data['email']}")
            return jsonify({
                'success': False,
                'message': 'Please enter a valid email address.',
                'error_code': 'INVALID_EMAIL'
            }), 400
        
        # Enhanced phone validation
        phone_pattern = r'^[\+]?[0-9\-\s\(\)]{7,20}$'
        if not re.match(phone_pattern, data['phone']):
            logger.warning(f"⚠️  Invalid phone format: {data['phone']}")
            return jsonify({
                'success': False,
                'message': 'Please enter a valid phone number.',
                'error_code': 'INVALID_PHONE'
            }), 400
        
        # Validate visitor type
        valid_visitor_types = ['1st Time Guest', '2nd Time Guest', 'Regular Attender', 'Church Family Member']
        if data['visitorType'] not in valid_visitor_types:
            logger.warning(f"⚠️  Invalid visitor type: {data['visitorType']}")
            return jsonify({
                'success': False,
                'message': 'Invalid visitor type selected.',
                'error_code': 'INVALID_VISITOR_TYPE'
            }), 400
        
        # Validate info interests if provided
        valid_interests = ['Becoming a Christian', 'Becoming a Member', 'Becoming a Volunteer', 'Baptism & Counselling']
        info_interests = data.get('infoInterests', [])
        if isinstance(info_interests, list):
            invalid_interests = [interest for interest in info_interests if interest not in valid_interests]
            if invalid_interests:
                logger.warning(f"⚠️  Invalid interests: {invalid_interests}")
                return jsonify({
                    'success': False,
                    'message': f'Invalid interests selected: {", ".join(invalid_interests)}',
                    'error_code': 'INVALID_INTERESTS'
                }), 400
        
        # Prepare invitation document with enhanced data
        invitation = {
            'name': str(data['name']).strip().title(),
            'phone': str(data['phone']).strip(),
            'email': str(data['email']).strip().lower(),
            'address': str(data.get('address', '')).strip(),
            'visitorType': data['visitorType'],
            'infoInterests': info_interests if isinstance(info_interests, list) else [],
            'prayerRequest': str(data.get('prayerRequest', '')).strip(),
            'created_at': datetime.utcnow(),
            'updated_at': datetime.utcnow(),
            'status': 'new',
            'source': 'web_form',
            'ip_address': request.environ.get('HTTP_X_FORWARDED_FOR', request.environ.get('REMOTE_ADDR', 'unknown')),
            'user_agent': request.headers.get('User-Agent', 'unknown')
        }
        
        logger.info(f"💾 Prepared invitation document for: {invitation['name']}")
        
        # Save to MongoDB Atlas
        result = save_invitation(invitation)
        
        if result:
            logger.info(f"✅ New invitation submitted by {invitation['name']} ({invitation['email']})")
            return jsonify({
                'success': True,
                'message': 'Form submitted successfully. God bless you!',
                'data': {
                    'name': invitation['name'],
                    'email': invitation['email'],
                    'submitted_at': invitation['created_at'].isoformat()
                }
            }), 201
        else:
            logger.error("❌ Failed to save invitation to database")
            return jsonify({
                'success': False,
                'message': 'Error saving to database. Please try again.',
                'error_code': 'DATABASE_ERROR'
            }), 500
            
    except Exception as e:
        logger.error(f"❌ Error processing invitation: {str(e)}", exc_info=True)
        return jsonify({
            'success': False,
            'message': 'An unexpected error occurred. Please try again.',
            'error_code': 'INTERNAL_ERROR'
        }), 500

@app.route('/api/health', methods=['GET'])
def health_check():
    """Comprehensive health check endpoint"""
    try:
        health_status = {
            'status': 'healthy',
            'message': 'Backend is running',
            'timestamp': datetime.utcnow().isoformat(),
            'version': '1.0.0',
            'environment': os.environ.get('FLASK_ENV', 'development')
        }
        
        # Test database connection
        db = get_db_connection()
        if db is not None:
            # Try to perform a simple operation
            db.test.find_one()
            health_status['database'] = 'connected'
            health_status['database_name'] = os.environ.get('DATABASE_NAME', 'upc_deparo_church')
            
            # Get basic stats
            try:
                stats = get_invitation_stats()
                if stats:
                    health_status['stats'] = {
                        'total_invitations': stats.get('total_invitations', 0),
                        'month_count': stats.get('month_count', 0)
                    }
            except Exception as e:
                logger.warning(f"Could not retrieve stats: {str(e)}")
            
            return jsonify(health_status), 200
        else:
            health_status['status'] = 'unhealthy'
            health_status['database'] = 'disconnected'
            health_status['message'] = 'Database connection failed'
            return jsonify(health_status), 500
            
    except Exception as e:
        logger.error(f"❌ Health check failed: {str(e)}")
        return jsonify({
            'status': 'unhealthy',
            'message': f'Health check failed: {str(e)}',
            'timestamp': datetime.utcnow().isoformat()
        }), 500

@app.route('/api/invitations', methods=['GET'])
def get_invitations_endpoint():
    """Get all invitations with pagination and filtering (admin endpoint)"""
    try:
        # Get query parameters
        limit = min(int(request.args.get('limit', 100)), 1000)  # Max 1000 records
        skip = int(request.args.get('skip', 0))
        visitor_type = request.args.get('visitor_type')
        status = request.args.get('status')
        
        # Build filter criteria
        filter_criteria = {}
        if visitor_type:
            filter_criteria['visitorType'] = visitor_type
        if status:
            filter_criteria['status'] = status
        
        # Get database connection
        db = get_db_connection()
        if db is None:
            return jsonify({
                'success': False,
                'message': 'Database connection failed',
                'error_code': 'DATABASE_ERROR'
            }), 500
        
        # Get invitations
        invitations = get_invitations(limit=limit, skip=skip, filter_criteria=filter_criteria)
        
        if invitations is None:
            return jsonify({
                'success': False,
                'message': 'Error fetching invitations',
                'error_code': 'FETCH_ERROR'
            }), 500
        
        # Convert ObjectId to string for JSON serialization
        for invitation in invitations:
            invitation['_id'] = str(invitation['_id'])
            if 'created_at' in invitation:
                invitation['created_at'] = invitation['created_at'].isoformat()
            if 'updated_at' in invitation:
                invitation['updated_at'] = invitation['updated_at'].isoformat()
        
        # Get total count for pagination
        total_count = db.invitations.count_documents(filter_criteria)
        
        return jsonify({
            'success': True,
            'data': invitations,
            'pagination': {
                'count': len(invitations),
                'total': total_count,
                'limit': limit,
                'skip': skip,
                'has_more': (skip + len(invitations)) < total_count
            },
            'filters': filter_criteria
        }), 200
        
    except Exception as e:
        logger.error(f"❌ Error fetching invitations: {str(e)}")
        return jsonify({
            'success': False,
            'message': 'Error fetching invitations',
            'error_code': 'INTERNAL_ERROR'
        }), 500

@app.route('/api/stats', methods=['GET'])
def get_stats_endpoint():
    """Get invitation statistics"""
    try:
        stats = get_invitation_stats()
        
        if stats is None:
            return jsonify({
                'success': False,
                'message': 'Error fetching statistics',
                'error_code': 'STATS_ERROR'
            }), 500
        
        return jsonify({
            'success': True,
            'data': stats,
            'generated_at': datetime.utcnow().isoformat()
        }), 200
        
    except Exception as e:
        logger.error(f"❌ Error fetching stats: {str(e)}")
        return jsonify({
            'success': False,
            'message': 'Error fetching statistics',
            'error_code': 'INTERNAL_ERROR'
        }), 500

@app.errorhandler(404)
def not_found(error):
    return jsonify({
        'success': False,
        'message': 'Endpoint not found',
        'error_code': 'NOT_FOUND'
    }), 404

@app.errorhandler(405)
def method_not_allowed(error):
    return jsonify({
        'success': False,
        'message': 'Method not allowed',
        'error_code': 'METHOD_NOT_ALLOWED'
    }), 405

@app.errorhandler(500)
def internal_error(error):
    logger.error(f"❌ Internal server error: {str(error)}")
    return jsonify({
        'success': False,
        'message': 'Internal server error',
        'error_code': 'INTERNAL_ERROR'
    }), 500

# Graceful shutdown
@atexit.register
def cleanup():
    """Clean up resources on application shutdown"""
    logger.info("🔄 Shutting down application...")
    close_connection()
    logger.info("👋 Application shutdown complete")

if __name__ == '__main__':
    port = int(os.environ.get('PORT', 5000))
    debug = os.environ.get('FLASK_ENV', 'development') == 'development'
    
    logger.info("🚀 Starting UPC Deparo Church Backend API")
    logger.info(f"🌐 Port: {port}")
    logger.info(f"🔧 Debug mode: {debug}")
    logger.info(f"🌍 Environment: {os.environ.get('FLASK_ENV', 'development')}")
    logger.info(f"🔗 CORS Origins: {cors_origins}")
    
    # Test database connection before starting
    if test_connection():
        logger.info("✅ Database connection verified - starting server")
        app.run(host='0.0.0.0', port=port, debug=debug)
    else:
        logger.error("❌ Database connection failed - cannot start server")
        logger.error("Please check your MongoDB Atlas connection string and network connectivity")