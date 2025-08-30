import os
from flask import Flask, request, jsonify
from flask_cors import CORS
from pymongo.mongo_client import MongoClient
from pymongo.server_api import ServerApi
from datetime import datetime, timezone
import logging
import time
from bson import ObjectId
import json
import certifi

# Set up logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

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
    """Connect to MongoDB Atlas with clean, secure configuration"""
    global client, db, submissions_collection
    
    max_retries = 3
    retry_delay = 2
    
    for attempt in range(max_retries):
        try:
            logger.info(f"🔄 Attempting to connect to MongoDB Atlas (attempt {attempt + 1}/{max_retries})...")
            
            # Close existing connection if any
            if client:
                try:
                    client.close()
                except:
                    pass
            
            # Create MongoDB client with clean, secure configuration
            client = MongoClient(
                MONGODB_URI,
                server_api=ServerApi('1'),
                # Clean TLS Configuration - ONLY these parameters
                tls=True,
                tlsCAFile=certifi.where(),
                # Connection timeouts
                connectTimeoutMS=30000,
                socketTimeoutMS=30000,
                serverSelectionTimeoutMS=30000,
                # Connection pool settings
                maxPoolSize=10,
                minPoolSize=1,
                maxIdleTimeMS=30000,
                # Retry settings
                retryWrites=True,
                retryReads=True,
                # Heartbeat settings
                heartbeatFrequencyMS=10000
            )
            
            # Test the connection with a ping
            client.admin.command('ping')
            logger.info("✅ Successfully connected to MongoDB Atlas!")
            
            # Initialize database and collection
            db = client[DATABASE_NAME]
            submissions_collection = db[COLLECTION_NAME]
            
            # Verify collection access with a simple count operation
            count = submissions_collection.count_documents({})
            logger.info(f"✅ Database '{DATABASE_NAME}' and collection '{COLLECTION_NAME}' accessible. Documents: {count}")
            
            return True
            
        except Exception as e:
            logger.error(f"❌ MongoDB connection attempt {attempt + 1} failed: {e}")
            if attempt < max_retries - 1:
                logger.info(f"⏳ Retrying in {retry_delay} seconds...")
                time.sleep(retry_delay)
                retry_delay *= 2  # Exponential backoff
            else:
                logger.error("❌ All MongoDB connection attempts failed")
                client = None
                db = None
                submissions_collection = None
                return False

def check_mongodb_connection():
    """Check if MongoDB is connected and attempt reconnection if needed"""
    global client, db, submissions_collection
    
    try:
        if client is None:
            logger.info("🔄 MongoDB client is None, attempting to reconnect...")
            return connect_to_mongodb()
        
        # Test the connection with a quick ping
        client.admin.command('ping')
        
        # Verify collection is accessible
        if submissions_collection is None:
            db = client[DATABASE_NAME]
            submissions_collection = db[COLLECTION_NAME]
        
        return True
        
    except Exception as e:
        logger.error(f"🔄 MongoDB connection lost: {e}")
        logger.info("🔄 Attempting to reconnect...")
        return connect_to_mongodb()

# Attempt initial connection to MongoDB
logger.info("🚀 Starting UPC Deparo Church Backend API...")
mongodb_connected = connect_to_mongodb()

class JSONEncoder(json.JSONEncoder):
    def default(self, o):
        if isinstance(o, ObjectId):
            return str(o)
        return json.JSONEncoder.default(self, o)

app.json_encoder = JSONEncoder

@app.route('/', methods=['GET'])
def health_check():
    """Enhanced health check endpoint with detailed MongoDB status"""
    db_status = "disconnected"
    mongodb_status = False
    connection_details = {}
    
    try:
        if check_mongodb_connection():
            db_status = "connected"
            mongodb_status = True
            # Get additional connection info
            try:
                server_info = client.server_info()
                connection_details = {
                    "server_version": server_info.get("version", "unknown"),
                    "database_name": DATABASE_NAME,
                    "collection_name": COLLECTION_NAME
                }
                # Test collection access
                doc_count = submissions_collection.count_documents({})
                connection_details["document_count"] = doc_count
            except Exception as e:
                logger.warning(f"Could not get server details: {e}")
        else:
            db_status = "connection_failed"
            connection_details = {"error": "Failed to establish connection"}
    except Exception as e:
        db_status = f"error: {str(e)}"
        connection_details = {"error": str(e)}
    
    response_data = {
        'status': 'success',
        'message': 'UPC Deparo Church Backend API is running',
        'timestamp': datetime.now(timezone.utc).isoformat(),
        'environment': 'production' if not os.getenv('DEBUG', 'False').lower() == 'true' else 'development',
        'database_status': db_status,
        'mongodb_connected': mongodb_status,
        'database_name': DATABASE_NAME,
        'collection_name': COLLECTION_NAME,
        'connection_details': connection_details
    }
    
    logger.info(f"Health check response: {response_data}")
    return jsonify(response_data)

@app.route('/api/submit-form', methods=['POST', 'OPTIONS'])
def submit_form():
    """Handle form submission and store data in MongoDB"""
    if request.method == 'OPTIONS':
        return jsonify({'status': 'success'}), 200
    
    # Check MongoDB connection before proceeding
    if not check_mongodb_connection():
        logger.error("Database connection unavailable for form submission")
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
        
        logger.info(f"Received form submission: {form_data.get('email', 'unknown')}")
        
        # Validate required fields - Updated with new field names
        required_fields = ['surname', 'firstName', 'dateOfSubmission']
        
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
        
        # Process department data
        department_value = form_data.get('department', '')
        # Validate department code
        valid_departments = ['AMD', 'LMD', 'YMD']
        department_code = department_value if department_value in valid_departments else None
        
        # Convert attendees status to readable format
        attendees_status_map = {
            'first-time': '1st Time Guest',
            'regular': 'Regular Attender'
        }
        
        # Prepare document for MongoDB with precise timestamp - Updated with new fields
        document = {
            'name': f"{form_data['surname']}, {form_data['firstName']}" + (f" {form_data['middleName']}" if form_data.get('middleName') else ""),
            'surname': form_data['surname'],
            'firstName': form_data['firstName'],
            'middleName': form_data.get('middleName', ''),
            'suffix': form_data.get('suffix', ''),
            'phone': form_data.get('contactNumber', ''),
            'email': form_data.get('email', ''),
            'address': form_data.get('address', ''),
            'attendeesStatus': attendees_status_map.get(form_data.get('attendeesStatus', ''), form_data.get('attendeesStatus', '')),
            'birthdate': form_data.get('birthdate', ''),
            'dateOfBaptism': form_data.get('dateOfBaptism', ''),  # Optional field
            'dateOfSubmission': form_data['dateOfSubmission'],
            'infoRequested': selected_interests,
            'department': department_code,
            'prayerRequest': form_data.get('prayerRequest', ''),
            'submittedAt': datetime.now(timezone.utc),  # Precise timestamp for sorting
            'status': 'active'
        }
        
        # Insert document into MongoDB
        result = submissions_collection.insert_one(document)
        
        if result.inserted_id:
            logger.info(f"✅ Form submitted successfully with ID: {result.inserted_id}")
            return jsonify({
                'status': 'success',
                'message': 'Form submitted successfully',
                'id': str(result.inserted_id),
                'timestamp': datetime.now(timezone.utc).isoformat()
            }), 201
        else:
            logger.error("Failed to insert document into MongoDB")
            return jsonify({
                'status': 'error',
                'message': 'Failed to save form data'
            }), 500
            
    except Exception as e:
        logger.error(f"❌ Error in submit_form: {str(e)}")
        return jsonify({
            'status': 'error',
            'message': 'Internal server error',
            'error': str(e)
        }), 500

@app.route('/api/submissions', methods=['GET', 'OPTIONS'])
def get_submissions():
    """Get all form submissions for admin dashboard with optimized performance"""
    if request.method == 'OPTIONS':
        return jsonify({'status': 'success'}), 200
    
    # Check MongoDB connection before proceeding
    if not check_mongodb_connection():
        logger.error("Database connection unavailable for getting submissions")
        return jsonify({
            'status': 'error',
            'message': 'Database connection unavailable. Please try again later.'
        }), 503
        
    try:
        # Get query parameters for filtering - Updated parameter name
        page = int(request.args.get('page', 1))
        limit = int(request.args.get('limit', 10))
        search = request.args.get('search', '')
        attendees_status = request.args.get('attendeesStatus', '')
        department = request.args.get('department', '')
        date_from = request.args.get('dateFrom', '')
        date_to = request.args.get('dateTo', '')
        
        logger.info(f"Getting submissions - page: {page}, limit: {limit}, search: '{search}'")
        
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
        
        # Add attendees status filter - Updated field name
        if attendees_status and attendees_status != 'All':
            query['attendeesStatus'] = attendees_status
        
        # Add department filter
        department = request.args.get('department', '')
        if department and department != 'all':
            if department not in ('AMD', 'LMD', 'YMD'):
                return jsonify({
                    'status': 'error',
                    'message': 'Invalid department'
                }), 400
            query['department'] = department
        
        # Add department filter
        if department and department != 'all':
            query['department'] = department
        
        # Add date range filter - Updated to use dateOfSubmission
        if date_from or date_to:
            date_query = {}
            if date_from:
                date_query['$gte'] = date_from
            if date_to:
                date_query['$lte'] = date_to
            query['dateOfSubmission'] = date_query
        
        # Calculate skip value for pagination
        skip = (page - 1) * limit
        
        # Handle sorting
        sort_param = request.args.get('sort', 'submittedAt:desc')
        if sort_param == 'submittedAt:desc':
            sort_spec = [('submittedAt', -1)]
        elif sort_param == 'submittedAt:asc':
            sort_spec = [('submittedAt', 1)]
        elif sort_param == 'surname:asc':
            sort_spec = [('surname', 1), ('firstName', 1)]
        elif sort_param == 'surname:desc':
            sort_spec = [('surname', -1), ('firstName', -1)]
        else:
            # fallback to default
            sort_spec = [('submittedAt', -1)]
        
        # Get total count with optimized query
        total_count = submissions_collection.count_documents(query)
        logger.info(f"Total documents matching query: {total_count}")
        
        # Get submissions with pagination and sorting
        submissions = list(submissions_collection.find(query)
                          .sort(sort_spec)
                          .skip(skip)
                          .limit(limit))
        
        # Convert ObjectId to string for JSON serialization
        for submission in submissions:
            submission['id'] = str(submission['_id'])
            del submission['_id']
            # Format dates
            if 'submittedAt' in submission:
                submission['submittedAt'] = submission['submittedAt'].isoformat()
        
        logger.info(f"✅ Retrieved {len(submissions)} submissions (page {page})")
        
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
        logger.error(f"❌ Error in get_submissions: {str(e)}")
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
        logger.error(f"❌ Error in get_submission: {str(e)}")
        return jsonify({
            'status': 'error',
            'message': 'Failed to fetch submission',
            'error': str(e)
        }), 500

@app.route('/api/submissions/<submission_id>', methods=['PUT', 'OPTIONS'])
def update_submission(submission_id):
    """Update a submission"""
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
        
        logger.info(f"Updating submission {submission_id}: {form_data.get('email', 'unknown')}")
        
        # Validate required fields
        required_fields = ['surname', 'firstName', 'dateOfSubmission']
        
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
        
        # Process department data
        department_value = form_data.get('department', '')
        department_code = None
        if department_value:
            # Map full labels to codes if needed
            department_map = {
                'AMD': 'AMD',
                'LMD': 'LMD', 
                'YMD': 'YMD',
                'Apostolic Men\'s Department (AMD)': 'AMD',
                'Ladies Ministries Department (LMD)': 'LMD',
                'Youth Ministries Department (YMD)': 'YMD'
            }
            department_code = department_map.get(department_value)
            if not department_code:
                return jsonify({
                    'status': 'error',
                    'message': 'Invalid department'
                }), 400
        
        # Convert attendees status to readable format
        attendees_status_map = {
            'first-time': '1st Time Guest',
            'regular': 'Regular Attender'
        }
        
        # Prepare update document
        update_document = {
            'name': f"{form_data['surname']}, {form_data['firstName']}" + (f" {form_data['middleName']}" if form_data.get('middleName') else ""),
            'surname': form_data['surname'],
            'firstName': form_data['firstName'],
            'middleName': form_data.get('middleName', ''),
            'suffix': form_data.get('suffix', ''),
            'phone': form_data.get('contactNumber', ''),
            'email': form_data.get('email', ''),
            'address': form_data.get('address', ''),
            'attendeesStatus': attendees_status_map.get(form_data.get('attendeesStatus', ''), form_data.get('attendeesStatus', '')),
            'birthdate': form_data.get('birthdate', ''),
            'dateOfBaptism': form_data.get('dateOfBaptism', ''),
            'dateOfSubmission': form_data['dateOfSubmission'],
            'infoRequested': selected_interests,
            'department': department_code,
            'prayerRequest': form_data.get('prayerRequest', ''),
            'updatedAt': datetime.now(timezone.utc)
        }
        
        # Update document in MongoDB
        result = submissions_collection.update_one(
            {'_id': ObjectId(submission_id)},
            {'$set': update_document}
        )
        
        if result.modified_count > 0:
            logger.info(f"✅ Submission updated successfully: {submission_id}")
            return jsonify({
                'status': 'success',
                'message': 'Submission updated successfully',
                'timestamp': datetime.now(timezone.utc).isoformat()
            })
        elif result.matched_count > 0:
            return jsonify({
                'status': 'success',
                'message': 'No changes were made to the submission',
                'timestamp': datetime.now(timezone.utc).isoformat()
            })
        else:
            return jsonify({
                'status': 'error',
                'message': 'Submission not found'
            }), 404
            
    except Exception as e:
        logger.error(f"❌ Error in update_submission: {str(e)}")
        return jsonify({
            'status': 'error',
            'message': 'Failed to update submission',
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
            logger.info(f"✅ Submission deleted successfully: {submission_id}")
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
        logger.error(f"❌ Error in delete_submission: {str(e)}")
        return jsonify({
            'status': 'error',
            'message': 'Failed to delete submission',
            'error': str(e)
        }), 500

@app.route('/api/submissions/batch-delete', methods=['DELETE', 'OPTIONS'])
def batch_delete_submissions():
    """Batch delete all active submissions (mark as deleted)"""
    if request.method == 'OPTIONS':
        return jsonify({'status': 'success'}), 200
    
    # Check MongoDB connection before proceeding
    if not check_mongodb_connection():
        logger.error("Database connection unavailable for batch delete")
        return jsonify({
            'status': 'error',
            'message': 'Database connection unavailable. Please try again later.'
        }), 503
        
    try:
        logger.info("🗑️ Starting batch delete of all active submissions...")
        
        # Count active submissions before deletion
        active_count = submissions_collection.count_documents({'status': 'active'})
        logger.info(f"Found {active_count} active submissions to delete")
        
        if active_count == 0:
            return jsonify({
                'status': 'success',
                'message': 'No active submissions to delete',
                'deleted_count': 0
            })
        
        # Update all active submissions to mark them as deleted
        result = submissions_collection.update_many(
            {'status': 'active'},
            {
                '$set': {
                    'status': 'deleted',
                    'deletedAt': datetime.now(timezone.utc),
                    'batchDeleted': True
                }
            }
        )
        
        logger.info(f"✅ Batch delete completed. Modified {result.modified_count} documents")
        
        return jsonify({
            'status': 'success',
            'message': f'Successfully deleted {result.modified_count} submissions',
            'deleted_count': result.modified_count
        })
        
    except Exception as e:
        logger.error(f"❌ Error in batch_delete_submissions: {str(e)}")
        return jsonify({
            'status': 'error',
            'message': 'Failed to delete submissions',
            'error': str(e)
        }), 500

@app.route('/api/stats', methods=['GET', 'OPTIONS'])
def get_stats():
    """Get statistics for admin dashboard with optimized aggregation"""
    if request.method == 'OPTIONS':
        return jsonify({'status': 'success'}), 200
    
    # Check MongoDB connection before proceeding
    if not check_mongodb_connection():
        logger.error("Database connection unavailable for getting stats")
        return jsonify({
            'status': 'error',
            'message': 'Database connection unavailable. Please try again later.'
        }), 503
        
    try:
        # Use aggregation pipeline for better performance - Updated field name
        pipeline = [
            {'$match': {'status': 'active'}},
            {'$group': {
                '_id': None,
                'totalSubmissions': {'$sum': 1},
                'firstTimeGuests': {
                    '$sum': {'$cond': [{'$eq': ['$attendeesStatus', '1st Time Guest']}, 1, 0]}
                },
                'regularAttenders': {
                    '$sum': {'$cond': [{'$eq': ['$attendeesStatus', 'Regular Attender']}, 1, 0]}
                },
                'prayerRequests': {
                    '$sum': {'$cond': [{'$ne': ['$prayerRequest', '']}, 1, 0]}
                }
            }}
        ]
        
        result = list(submissions_collection.aggregate(pipeline))
        
        if result:
            stats_data = {
                'totalSubmissions': result[0].get('totalSubmissions', 0),
                'firstTimeGuests': result[0].get('firstTimeGuests', 0),
                'regularAttenders': result[0].get('regularAttenders', 0),
                'prayerRequests': result[0].get('prayerRequests', 0)
            }
        else:
            stats_data = {
                'totalSubmissions': 0,
                'firstTimeGuests': 0,
                'regularAttenders': 0,
                'prayerRequests': 0
            }
        
        logger.info(f"✅ Stats retrieved: {stats_data}")
        
        return jsonify({
            'status': 'success',
            'data': stats_data
        })
        
    except Exception as e:
        logger.error(f"❌ Error in get_stats: {str(e)}")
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