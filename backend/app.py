import os
from flask import Flask, request, jsonify
from flask_cors import CORS
from pymongo.mongo_client import MongoClient
from pymongo.server_api import ServerApi
from datetime import datetime, timezone
import ssl
from bson import ObjectId
import json

app = Flask(__name__)

# Production CORS configuration
cors_origins = os.getenv('CORS_ORIGINS', 'https://upcdeparochurch.netlify.app,http://localhost:3000,http://localhost:5173').split(',')
CORS(app, origins=cors_origins, supports_credentials=True)

# MongoDB Atlas connection - using environment variable for production
MONGODB_URI = os.getenv('MONGODB_URI', 'mongodb+srv://waletcharlesjames3:1flMCvCshwfRLv8F@cluster0.iwir26l.mongodb.net/?retryWrites=true&w=majority&appName=Cluster0')
DATABASE_NAME = os.getenv('DATABASE_NAME', 'upc_deparo_church')
COLLECTION_NAME = os.getenv('COLLECTION_NAME', 'form_submissions')

# Initialize client and database variables
client = None
db = None
submissions_collection = None

def connect_to_mongodb():
    """Connect to MongoDB Atlas with proper SSL/TLS configuration"""
    global client, db, submissions_collection
    
    try:
        print("🔄 Attempting to connect to MongoDB Atlas...")
        
        # Create MongoDB client with proper TLS configuration for Render
        client = MongoClient(
            MONGODB_URI,
            server_api=ServerApi('1'),
            connectTimeoutMS=30000,
            socketTimeoutMS=30000,
            serverSelectionTimeoutMS=30000,
            maxPoolSize=10,
            retryWrites=True,
            # Use TLS instead of SSL for better compatibility
            tls=True,
            tlsAllowInvalidCertificates=True,
            tlsInsecure=True
        )
        
        # Test the connection with a ping
        client.admin.command('ping')
        print("✅ Successfully connected to MongoDB Atlas!")
        
        # Initialize database and collection
        db = client[DATABASE_NAME]
        submissions_collection = db[COLLECTION_NAME]
        
        # Verify collection access
        submissions_collection.count_documents({})
        print(f"✅ Database '{DATABASE_NAME}' and collection '{COLLECTION_NAME}' accessible")
        
        return True
        
    except Exception as e:
        print(f"❌ Error connecting to MongoDB: {e}")
        client = None
        db = None
        submissions_collection = None
        return False

def check_mongodb_connection():
    """Check if MongoDB is connected and attempt reconnection if needed"""
    global client, db, submissions_collection
    
    try:
        if client is None:
            print("🔄 MongoDB client is None, attempting to reconnect...")
            return connect_to_mongodb()
        
        # Test the connection
        client.admin.command('ping')
        return True
        
    except Exception as e:
        print(f"🔄 MongoDB connection lost: {e}")
        print("🔄 Attempting to reconnect...")
        return connect_to_mongodb()

# Attempt initial connection to MongoDB
mongodb_connected = connect_to_mongodb()

class JSONEncoder(json.JSONEncoder):
    def default(self, o):
        if isinstance(o, ObjectId):
            return str(o)
        return json.JSONEncoder.default(self, o)

app.json_encoder = JSONEncoder

@app.route('/', methods=['GET'])
def health_check():
    """Health check endpoint with MongoDB status"""
    db_status = "disconnected"
    mongodb_status = False
    
    try:
        if check_mongodb_connection():
            db_status = "connected"
            mongodb_status = True
        else:
            db_status = "connection_failed"
    except Exception as e:
        db_status = f"error: {str(e)}"
    
    return jsonify({
        'status': 'success',
        'message': 'UPC Deparo Church Backend API is running',
        'timestamp': datetime.now(timezone.utc).isoformat(),
        'environment': 'production' if not os.getenv('DEBUG', 'False').lower() == 'true' else 'development',
        'database_status': db_status,
        'mongodb_connected': mongodb_status,
        'database_name': DATABASE_NAME,
        'collection_name': COLLECTION_NAME
    })

@app.route('/api/submit-form', methods=['POST', 'OPTIONS'])
def submit_form():
    """Handle form submission and store data in MongoDB"""
    if request.method == 'OPTIONS':
        return jsonify({'status': 'success'}), 200
    
    # Check MongoDB connection before proceeding
    if not check_mongodb_connection():
        return jsonify({
            'status': 'error',
            'message': 'Database connection unavailable. Please try again later.'
        }), 503
        
    try:
        # Get JSON data from request
        form_data = request.get_json()
        
        if not form_data:
            return jsonify({
                'status': 'error',
                'message': 'No data provided'
            }), 400
        
        # Validate required fields
        required_fields = ['surname', 'firstName', 'middleName', 'suffix', 'address', 
                          'birthdate', 'contactNumber', 'email', 'date', 'guestStatus']
        
        for field in required_fields:
            if field not in form_data or not form_data[field]:
                return jsonify({
                    'status': 'error',
                    'message': f'Missing required field: {field}'
                }), 400
        
        # Process interests data
        interests_data = form_data.get('interests', {})
        selected_interests = []
        
        if interests_data.get('christian', False):
            selected_interests.append('Becoming a Christian')
        if interests_data.get('volunteer', False):
            selected_interests.append('Volunteer')
        if interests_data.get('member', False):
            selected_interests.append('Small Group')
        if interests_data.get('baptism', False):
            selected_interests.append('Baptism & Counseling')
        
        # Convert guest status to readable format
        guest_status_map = {
            'first-time': '1st Time Guest',
            'regular': 'Regular Attender'
        }
        
        # Prepare document for MongoDB
        document = {
            'name': f"{form_data['surname']}, {form_data['firstName']} {form_data['middleName']}",
            'surname': form_data['surname'],
            'firstName': form_data['firstName'],
            'middleName': form_data['middleName'],
            'suffix': form_data['suffix'],
            'phone': form_data['contactNumber'],
            'email': form_data['email'],
            'address': form_data['address'],
            'guestStatus': guest_status_map.get(form_data['guestStatus'], form_data['guestStatus']),
            'birthdate': form_data['birthdate'],
            'date': form_data['date'],
            'infoRequested': selected_interests,
            'prayerRequest': form_data.get('prayerRequest', ''),
            'submittedAt': datetime.now(timezone.utc),
            'status': 'active'
        }
        
        # Insert document into MongoDB
        result = submissions_collection.insert_one(document)
        
        if result.inserted_id:
            print(f"✅ Form submitted successfully with ID: {result.inserted_id}")
            return jsonify({
                'status': 'success',
                'message': 'Form submitted successfully',
                'id': str(result.inserted_id),
                'timestamp': datetime.now(timezone.utc).isoformat()
            }), 201
        else:
            return jsonify({
                'status': 'error',
                'message': 'Failed to save form data'
            }), 500
            
    except Exception as e:
        print(f"❌ Error in submit_form: {str(e)}")
        return jsonify({
            'status': 'error',
            'message': 'Internal server error',
            'error': str(e)
        }), 500

@app.route('/api/submissions', methods=['GET', 'OPTIONS'])
def get_submissions():
    """Get all form submissions for admin dashboard"""
    if request.method == 'OPTIONS':
        return jsonify({'status': 'success'}), 200
    
    # Check MongoDB connection before proceeding
    if not check_mongodb_connection():
        return jsonify({
            'status': 'error',
            'message': 'Database connection unavailable. Please try again later.'
        }), 503
        
    try:
        # Get query parameters for filtering
        page = int(request.args.get('page', 1))
        limit = int(request.args.get('limit', 10))
        search = request.args.get('search', '')
        guest_status = request.args.get('guestStatus', '')
        date_from = request.args.get('dateFrom', '')
        date_to = request.args.get('dateTo', '')
        
        # Build query
        query = {'status': 'active'}
        
        # Add search filter
        if search:
            query['$or'] = [
                {'name': {'$regex': search, '$options': 'i'}},
                {'email': {'$regex': search, '$options': 'i'}},
                {'phone': {'$regex': search, '$options': 'i'}},
                {'address': {'$regex': search, '$options': 'i'}}
            ]
        
        # Add guest status filter
        if guest_status and guest_status != 'All':
            query['guestStatus'] = guest_status
        
        # Add date range filter
        if date_from or date_to:
            date_query = {}
            if date_from:
                date_query['$gte'] = date_from
            if date_to:
                date_query['$lte'] = date_to
            query['date'] = date_query
        
        # Calculate skip value for pagination
        skip = (page - 1) * limit
        
        # Get total count
        total_count = submissions_collection.count_documents(query)
        
        # Get submissions with pagination
        submissions = list(submissions_collection.find(query)
                          .sort('submittedAt', -1)
                          .skip(skip)
                          .limit(limit))
        
        # Convert ObjectId to string for JSON serialization
        for submission in submissions:
            submission['id'] = str(submission['_id'])
            del submission['_id']
            # Format dates
            if 'submittedAt' in submission:
                submission['submittedAt'] = submission['submittedAt'].isoformat()
        
        print(f"✅ Retrieved {len(submissions)} submissions (page {page})")
        
        return jsonify({
            'status': 'success',
            'data': submissions,
            'pagination': {
                'page': page,
                'limit': limit,
                'total': total_count,
                'pages': (total_count + limit - 1) // limit
            }
        })
        
    except Exception as e:
        print(f"❌ Error in get_submissions: {str(e)}")
        return jsonify({
            'status': 'error',
            'message': 'Failed to fetch submissions',
            'error': str(e)
        }), 500

@app.route('/api/submissions/<submission_id>', methods=['GET', 'OPTIONS'])
def get_submission(submission_id):
    """Get a specific submission by ID"""
    if request.method == 'OPTIONS':
        return jsonify({'status': 'success'}), 200
    
    # Check MongoDB connection before proceeding
    if not check_mongodb_connection():
        return jsonify({
            'status': 'error',
            'message': 'Database connection unavailable. Please try again later.'
        }), 503
        
    try:
        submission = submissions_collection.find_one({'_id': ObjectId(submission_id)})
        
        if not submission:
            return jsonify({
                'status': 'error',
                'message': 'Submission not found'
            }), 404
        
        # Convert ObjectId to string
        submission['id'] = str(submission['_id'])
        del submission['_id']
        
        # Format dates
        if 'submittedAt' in submission:
            submission['submittedAt'] = submission['submittedAt'].isoformat()
        
        return jsonify({
            'status': 'success',
            'data': submission
        })
        
    except Exception as e:
        print(f"❌ Error in get_submission: {str(e)}")
        return jsonify({
            'status': 'error',
            'message': 'Failed to fetch submission',
            'error': str(e)
        }), 500

@app.route('/api/submissions/<submission_id>', methods=['DELETE', 'OPTIONS'])
def delete_submission(submission_id):
    """Soft delete a submission (mark as inactive)"""
    if request.method == 'OPTIONS':
        return jsonify({'status': 'success'}), 200
    
    # Check MongoDB connection before proceeding
    if not check_mongodb_connection():
        return jsonify({
            'status': 'error',
            'message': 'Database connection unavailable. Please try again later.'
        }), 503
        
    try:
        result = submissions_collection.update_one(
            {'_id': ObjectId(submission_id)},
            {'$set': {'status': 'deleted', 'deletedAt': datetime.now(timezone.utc)}}
        )
        
        if result.modified_count > 0:
            return jsonify({
                'status': 'success',
                'message': 'Submission deleted successfully'
            })
        else:
            return jsonify({
                'status': 'error',
                'message': 'Submission not found'
            }), 404
            
    except Exception as e:
        print(f"❌ Error in delete_submission: {str(e)}")
        return jsonify({
            'status': 'error',
            'message': 'Failed to delete submission',
            'error': str(e)
        }), 500

@app.route('/api/stats', methods=['GET', 'OPTIONS'])
def get_stats():
    """Get statistics for admin dashboard"""
    if request.method == 'OPTIONS':
        return jsonify({'status': 'success'}), 200
    
    # Check MongoDB connection before proceeding
    if not check_mongodb_connection():
        return jsonify({
            'status': 'error',
            'message': 'Database connection unavailable. Please try again later.'
        }), 503
        
    try:
        # Total submissions
        total_submissions = submissions_collection.count_documents({'status': 'active'})
        
        # First time guests
        first_time_guests = submissions_collection.count_documents({
            'status': 'active',
            'guestStatus': '1st Time Guest'
        })
        
        # Regular attenders
        regular_attenders = submissions_collection.count_documents({
            'status': 'active',
            'guestStatus': 'Regular Attender'
        })
        
        # Prayer requests
        prayer_requests = submissions_collection.count_documents({
            'status': 'active',
            'prayerRequest': {'$ne': ''}
        })
        
        stats_data = {
            'totalSubmissions': total_submissions,
            'firstTimeGuests': first_time_guests,
            'regularAttenders': regular_attenders,
            'prayerRequests': prayer_requests
        }
        
        print(f"✅ Stats retrieved: {stats_data}")
        
        return jsonify({
            'status': 'success',
            'data': stats_data
        })
        
    except Exception as e:
        print(f"❌ Error in get_stats: {str(e)}")
        return jsonify({
            'status': 'error',
            'message': 'Failed to fetch statistics',
            'error': str(e)
        }), 500

@app.errorhandler(404)
def not_found(error):
    return jsonify({
        'status': 'error',
        'message': 'Endpoint not found'
    }), 404

@app.errorhandler(500)
def internal_error(error):
    return jsonify({
        'status': 'error',
        'message': 'Internal server error'
    }), 500

if __name__ == '__main__':
    port = int(os.environ.get('PORT', 5000))
    debug = os.environ.get('DEBUG', 'False').lower() == 'true'
    
    print("=" * 60)
    print("🏛️  UPC DEPARO CHURCH BACKEND API")
    print("=" * 60)
    print(f"🚀 Starting server on port {port}")
    print(f"🔧 Debug mode: {debug}")
    print(f"🌐 Environment: {'Development' if debug else 'Production'}")
    print(f"🔗 CORS Origins: {cors_origins}")
    print(f"🗄️  MongoDB Connected: {mongodb_connected}")
    print(f"📊 Database: {DATABASE_NAME}")
    print(f"📋 Collection: {COLLECTION_NAME}")
    print("=" * 60)
    
    app.run(host='0.0.0.0', port=port, debug=debug)