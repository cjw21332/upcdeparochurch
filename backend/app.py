import os
from pathlib import Path
from flask import Flask, request, jsonify
from flask_cors import CORS
from pymongo.mongo_client import MongoClient
from pymongo.server_api import ServerApi
from dotenv import load_dotenv
from datetime import datetime, timezone
import logging
from bson import ObjectId
import json
import certifi
import re
from security import init_security, limiter, cache, cached_read

load_dotenv(Path(__file__).resolve().with_name('.env'))

# Set up logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = Flask(__name__)
init_security(app)

# Production CORS configuration
cors_origins = os.getenv('CORS_ORIGINS', 'https://upcdeparochurch.netlify.app,http://localhost:3000,http://localhost:5173').split(',')
CORS(app, origins=[origin.strip() for origin in cors_origins],
     allow_headers=['Content-Type', 'Authorization'], methods=['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'])

# MongoDB Atlas connection - using environment variable for production
MONGODB_URI = os.getenv('MONGODB_URI', '')
DATABASE_NAME = os.getenv('DATABASE_NAME', 'upc_deparo_church')
COLLECTION_NAME = os.getenv('COLLECTION_NAME', 'form_submissions')

# Initialize client and database variables
client = None
db = None
submissions_collection = None

def connect_to_mongodb():
    global client, db, submissions_collection
    if not MONGODB_URI:
        return False
    try:
        client = MongoClient(
            MONGODB_URI, server_api=ServerApi('1'), tls=True, tlsCAFile=certifi.where(),
            connectTimeoutMS=5000, serverSelectionTimeoutMS=5000, socketTimeoutMS=10000,
            waitQueueTimeoutMS=3000, maxPoolSize=50, minPoolSize=0,
            retryWrites=True, retryReads=True)
        db = client[DATABASE_NAME]
        submissions_collection = db[COLLECTION_NAME]
        return True
    except Exception:
        logger.exception('Could not initialize database client')
        client = None
        db = None
        submissions_collection = None
        return False


def check_mongodb_connection():
    # PyMongo manages connection recovery and pooling; avoid a ping per request.
    return submissions_collection is not None or connect_to_mongodb()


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
    try:
        if not check_mongodb_connection():
            raise RuntimeError('Database unavailable')
        client.admin.command('ping')
        return jsonify(status='success', mongodb_connected=True)
    except Exception:
        return jsonify(status='error', mongodb_connected=False), 503

@app.route('/api/submit-form', methods=['POST', 'OPTIONS'])
@limiter.limit('10 per minute;100 per hour')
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
        department_code = form_data.get('department', '').strip()
        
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
            'message': 'Internal server error'
        }), 500

@app.route('/api/submissions', methods=['GET', 'OPTIONS'])
@cached_read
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
        if page < 1 or not 1 <= limit <= 1000:
            return jsonify({'status': 'error', 'message': 'Invalid pagination (limit must be 1–1000)'}), 400
        sort_order = request.args.get('sort', 'newest')
        if sort_order not in ('newest', 'oldest', 'a-z', 'z-a'):
            return jsonify({'status': 'error', 'message': 'Invalid sort order'}), 400
        search = request.args.get('search', '')
        attendees_status = request.args.get('attendeesStatus', request.args.get('guestStatus', '')).strip().lower()
        department = request.args.get('department', '').strip().lower()
        date_from = request.args.get('dateFrom', '')
        date_to = request.args.get('dateTo', '')
        info_requested = request.args.get('infoRequested', '')
        
        
        # Build query
        query = {'status': 'active'}
        
        # Add search filter
        if search:
            search = re.escape(search[:200])
            query['$or'] = [
                {'name': {'$regex': search, '$options': 'i'}},
                {'email': {'$regex': search, '$options': 'i'}},
                {'phone': {'$regex': search, '$options': 'i'}},
                {'address': {'$regex': search, '$options': 'i'}}
            ]
        
        # Add attendees status filter - Updated field name
        if attendees_status and attendees_status != 'all':
            aliases = {'first-time': ['first-time', '1st time guest'],
                       '1st time guest': ['first-time', '1st time guest'],
                       'regular': ['regular', 'regular attender'],
                       'regular attender': ['regular', 'regular attender']}
            if attendees_status not in aliases:
                return jsonify({'status': 'error', 'message': 'Invalid attendees status'}), 400
            status_pattern = r'^\s*(?:' + '|'.join(re.escape(v) for v in aliases[attendees_status]) + r')\s*$'
            query.setdefault('$and', []).append({'$or': [
                {'attendeesStatus': {'$regex': status_pattern, '$options': 'i'}},
                {'attendeesStatus': {'$in': [None, '']},
                 'guestStatus': {'$regex': status_pattern, '$options': 'i'}}]})
        
        # Add department filter
        if department and department != 'all':
            department_labels = {
                'amd': "apostolic men's department (amd)",
                'lmd': 'ladies ministries department (lmd)',
                'ymd': 'youth ministries department (ymd)'
            }
            # Older records may store the full label instead of the form's code.
            query['$expr'] = {'$in': [
                {'$toLower': {'$trim': {'input': {'$ifNull': ['$department', '']}}}},
                [department, department_labels.get(department, department)]
            ]}
        
        # Compare dates as dates, including older records stored as MM/DD/YYYY.
        if date_from or date_to:
            date_value = {'$dateFromString': {
                'dateString': {'$ifNull': ['$dateOfSubmission', '$date']},
                'format': '%m/%d/%Y',
                'onError': {'$convert': {'input': {'$ifNull': ['$dateOfSubmission', '$date']},
                                       'to': 'date', 'onError': None, 'onNull': None}},
                'onNull': None}}
            comparisons = []
            if date_from:
                comparisons.append({'$gte': [date_value, datetime.strptime(date_from, '%Y-%m-%d').replace(tzinfo=timezone.utc)]})
            if date_to:
                comparisons.append({'$lte': [date_value, datetime.strptime(date_to, '%Y-%m-%d').replace(
                    hour=23, minute=59, second=59, microsecond=999999, tzinfo=timezone.utc)]})
            query.setdefault('$and', []).append({'$expr': {'$and': comparisons}})
        if info_requested:
            choices = info_requested.split('|')
            if any(value not in ('Becoming a Christian', 'Volunteer', 'Small Group', 'Baptism & Counseling') for value in choices):
                return jsonify({'status': 'error', 'message': 'Invalid information filter'}), 400
            query['infoRequested'] = {'$in': choices}
        
        # Calculate skip value for pagination
        skip = (page - 1) * limit
        
        # Get total count with optimized query
        total_count = submissions_collection.count_documents(query)
        logger.info(f"Total documents matching query: {total_count}")
        
        # Sort the entire result before pagination; form dates use MM/DD/YYYY.
        direction = -1 if sort_order in ('newest', 'z-a') else 1
        sort_fields = ({'_sortSurname': direction, '_sortFirstName': direction, '_id': direction}
                       if sort_order in ('a-z', 'z-a') else
                       {'_sortDate': direction, 'submittedAt': direction, '_id': direction})
        submissions = list(submissions_collection.aggregate([
            {'$match': query},
            {'$addFields': {
                '_sortSurname': {'$trim': {'input': {'$ifNull': ['$surname', '']}}},
                '_sortFirstName': {'$trim': {'input': {'$ifNull': ['$firstName', '']}}},
                '_sortDate': {'$dateFromString': {
                'dateString': '$dateOfSubmission',
                'format': '%m/%d/%Y',
                'onError': {'$convert': {
                    'input': '$dateOfSubmission', 'to': 'date',
                    'onError': '$submittedAt', 'onNull': '$submittedAt'
                }},
                'onNull': '$submittedAt'
            }}}},
            {'$sort': sort_fields},
            {'$skip': skip},
            {'$limit': limit},
            {'$project': {'_sortDate': 0, '_sortSurname': 0, '_sortFirstName': 0}}
        ], collation={'locale': 'en', 'strength': 2}))
        
        # Convert ObjectId to string for JSON serialization
        for submission in submissions:
            status = submission.get('attendeesStatus') or submission.get('guestStatus', '')
            submission['attendeesStatus'] = {'first-time': '1st Time Guest', '1st time guest': '1st Time Guest',
                                             'regular': 'Regular Attender', 'regular attender': 'Regular Attender'}.get(status.strip().lower(), status)
            submission.setdefault('dateOfSubmission', submission.get('date', ''))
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
        
    except ValueError:
        return jsonify({'status': 'error', 'message': 'Invalid pagination'}), 400
    except Exception as e:
        logger.error(f"❌ Error in get_submissions: {str(e)}")
        return jsonify({
            'status': 'error',
            'message': 'Failed to fetch submissions'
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
        submission = submissions_collection.find_one({'_id': ObjectId(submission_id), 'status': 'active'})
        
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
            'message': 'Failed to fetch submission'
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
        department_code = form_data.get('department', '').strip()
        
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
            {'_id': ObjectId(submission_id), 'status': 'active'},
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
            'message': 'Failed to update submission'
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
            {'_id': ObjectId(submission_id), 'status': 'active'},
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
            'message': 'Failed to delete submission'
        }), 500

@app.route('/api/submissions/batch-delete', methods=['DELETE', 'OPTIONS'])
def batch_delete_submissions():
    """Soft-delete only the explicitly selected active submissions."""
    if request.method == 'OPTIONS':
        return jsonify({'status': 'success'}), 200
    
    data = request.get_json(silent=True)
    ids = data.get('ids') if isinstance(data, dict) else None
    if (not isinstance(ids, list) or not 1 <= len(ids) <= 1000
            or any(not isinstance(value, str) or not ObjectId.is_valid(value) for value in ids)):
        return jsonify(status='error', message='Provide 1–1000 valid submission IDs'), 400

    # Check MongoDB connection before proceeding
    if not check_mongodb_connection():
        logger.error("Database connection unavailable for batch delete")
        return jsonify({
            'status': 'error',
            'message': 'Database connection unavailable. Please try again later.'
        }), 503
        
    try:
        # One database write and one rate-limit charge for a selected batch.
        result = submissions_collection.update_many(
            {'status': 'active', '_id': {'$in': [ObjectId(value) for value in ids]}},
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
            'message': 'Failed to delete submissions'
        }), 500

@app.route('/api/stats', methods=['GET', 'OPTIONS'])
@cached_read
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
                    '$sum': {'$cond': [{'$in': [{'$toLower': {'$trim': {'input': {'$ifNull': ['$attendeesStatus', '$guestStatus']}}}}, ['first-time', '1st time guest']]}, 1, 0]}
                },
                'regularAttenders': {
                    '$sum': {'$cond': [{'$in': [{'$toLower': {'$trim': {'input': {'$ifNull': ['$attendeesStatus', '$guestStatus']}}}}, ['regular', 'regular attender']]}, 1, 0]}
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
            'message': 'Failed to fetch statistics'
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
