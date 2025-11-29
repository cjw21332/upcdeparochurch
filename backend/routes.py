from flask import Blueprint, request, jsonify
from models import FormSubmission
from datetime import datetime
import logging

# Set up logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# Create blueprint
api = Blueprint('api', __name__, url_prefix='/api')

# Initialize model
form_model = FormSubmission()

@api.route('/health', methods=['GET'])
def health_check():
    """Health check endpoint"""
    return jsonify({
        'status': 'success',
        'message': 'UPC Deparo Church Backend API is running',
        'timestamp': datetime.utcnow().isoformat()
    })

@api.route('/submit-form', methods=['POST'])
def submit_form():
    """Handle form submission"""
    try:
        form_data = request.get_json()
        
        if not form_data:
            return jsonify({
                'status': 'error',
                'message': 'No data provided'
            }), 400
        
        # Log the received data for debugging
        logger.info(f"Received form data: {form_data}")
        logger.info(f"Department value: {form_data.get('department', 'NOT PROVIDED')}")
        
        # Validate required fields - handle both frontend and backend field names
        required_fields = ['surname', 'firstName', 'middleName', 'suffix', 'address', 
                          'birthdate', 'contactNumber', 'email']
        
        missing_fields = [field for field in required_fields if not form_data.get(field)]
        if missing_fields:
            return jsonify({
                'status': 'error',
                'message': f'Missing required fields: {", ".join(missing_fields)}'
            }), 400
        
        # Create submission
        submission_id = form_model.create(form_data)
        
        if submission_id:
            logger.info(f"Form submitted successfully with ID: {submission_id}")
            return jsonify({
                'status': 'success',
                'message': 'Form submitted successfully',
                'id': submission_id,
                'timestamp': datetime.utcnow().isoformat()
            }), 201
        else:
            return jsonify({
                'status': 'error',
                'message': 'Failed to save form data'
            }), 500
            
    except Exception as e:
        logger.error(f"Error in submit_form: {str(e)}")
        return jsonify({
            'status': 'error',
            'message': 'Internal server error',
            'error': str(e)
        }), 500

@api.route('/submissions', methods=['GET'])
def get_submissions():
    """Get all form submissions"""
    try:
        # Get query parameters
        page = int(request.args.get('page', 1))
        limit = int(request.args.get('limit', 10))
        search = request.args.get('search', '')
        guest_status = request.args.get('guestStatus', '')
        department = request.args.get('department', '')
        date_from = request.args.get('dateFrom', '')
        date_to = request.args.get('dateTo', '')
        
        # Build query
        query = {'status': 'active'}
        
        if search:
            query['$or'] = [
                {'name': {'$regex': search, '$options': 'i'}},
                {'email': {'$regex': search, '$options': 'i'}},
                {'phone': {'$regex': search, '$options': 'i'}},
                {'address': {'$regex': search, '$options': 'i'}}
            ]
        
        if guest_status and guest_status != 'All':
            query['guestStatus'] = guest_status
        
        if department and department != '':
            # Map department code to full name for filtering
            department_map = {
                'amd': "Apostolic Men's Department (AMD)",
                'AMD': "Apostolic Men's Department (AMD)",
                'lmd': 'Ladies Ministries Department (LMD)',
                'LMD': 'Ladies Ministries Department (LMD)',
                'ymd': 'Youth Ministries Department (YMD)',
                'YMD': 'Youth Ministries Department (YMD)'
            }
            mapped_department = department_map.get(department, department)
            logger.info(f"Filtering by department: {department} -> {mapped_department}")
            query['department'] = mapped_department
        
        if date_from or date_to:
            date_query = {}
            if date_from:
                date_query['$gte'] = date_from
            if date_to:
                date_query['$lte'] = date_to
            query['date'] = date_query
        
        result = form_model.find_all(query, page, limit)
        
        return jsonify({
            'status': 'success',
            'data': result['data'],
            'pagination': {
                'page': result['page'],
                'limit': result['limit'],
                'total': result['total'],
                'pages': result['pages']
            }
        })
        
    except Exception as e:
        logger.error(f"Error in get_submissions: {str(e)}")
        return jsonify({
            'status': 'error',
            'message': 'Failed to fetch submissions',
            'error': str(e)
        }), 500

@api.route('/submissions/<submission_id>', methods=['GET'])
def get_submission(submission_id):
    """Get specific submission"""
    try:
        submission = form_model.find_by_id(submission_id)
        
        if not submission:
            return jsonify({
                'status': 'error',
                'message': 'Submission not found'
            }), 404
        
        return jsonify({
            'status': 'success',
            'data': submission
        })
        
    except Exception as e:
        logger.error(f"Error in get_submission: {str(e)}")
        return jsonify({
            'status': 'error',
            'message': 'Failed to fetch submission',
            'error': str(e)
        }), 500

@api.route('/submissions/<submission_id>', methods=['PUT'])
def update_submission(submission_id):
    """Update submission"""
    try:
        form_data = request.get_json()
        
        if not form_data:
            return jsonify({
                'status': 'error',
                'message': 'No data provided'
            }), 400
        
        # Map the frontend field names to backend field names
        update_data = {
            'surname': form_data.get('surname'),
            'firstName': form_data.get('firstName'),
            'middleName': form_data.get('middleName'),
            'suffix': form_data.get('suffix'),
            'phone': form_data.get('contactNumber'),
            'email': form_data.get('email'),
            'address': form_data.get('address'),
            'birthdate': form_data.get('birthdate'),
            'dateOfBaptism': form_data.get('dateOfBaptism'),
            'guestStatus': form_model._map_guest_status(form_data.get('attendeesStatus', '')),
            'infoRequested': form_model._process_interests(form_data.get('interests', {})),
            'department': form_model._map_department(form_data.get('department', '')),
            'prayerRequest': form_data.get('prayerRequest', '')
        }
        
        success = form_model.update(submission_id, update_data)
        
        if success:
            logger.info(f"Submission updated successfully with ID: {submission_id}")
            return jsonify({
                'status': 'success',
                'message': 'Submission updated successfully',
                'id': submission_id,
                'timestamp': datetime.utcnow().isoformat()
            })
        else:
            return jsonify({
                'status': 'error',
                'message': 'Submission not found'
            }), 404
            
    except Exception as e:
        logger.error(f"Error in update_submission: {str(e)}")
        return jsonify({
            'status': 'error',
            'message': 'Failed to update submission',
            'error': str(e)
        }), 500

@api.route('/submissions/<submission_id>', methods=['DELETE'])
def delete_submission(submission_id):
    """Delete submission"""
    try:
        success = form_model.delete(submission_id)
        
        if success:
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
        logger.error(f"Error in delete_submission: {str(e)}")
        return jsonify({
            'status': 'error',
            'message': 'Failed to delete submission',
            'error': str(e)
        }), 500

@api.route('/stats', methods=['GET'])
def get_stats():
    """Get statistics"""
    try:
        stats = form_model.get_stats()
        
        return jsonify({
            'status': 'success',
            'data': stats
        })
        
    except Exception as e:
        logger.error(f"Error in get_stats: {str(e)}")
        return jsonify({
            'status': 'error',
            'message': 'Failed to fetch statistics',
            'error': str(e)
        }), 500