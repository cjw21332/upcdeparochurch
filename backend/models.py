from datetime import datetime
from bson import ObjectId
from database import get_collection

class FormSubmission:
    def __init__(self):
        self.collection = get_collection('form_submissions')
    
    def create(self, data):
        """Create a new form submission"""
        # Handle both frontend and backend field names
        guest_status = data.get('guestStatus') or data.get('attendeesStatus', '')
        submission_date = data.get('date') or data.get('dateOfSubmission', '')
        date_of_baptism = data.get('dateOfBaptism', '')
        department_code = data.get('department', '')
        
        # Map department
        mapped_department = self._map_department(department_code)
        
        document = {
            'name': f"{data['surname']}, {data['firstName']} {data['middleName']}",
            'surname': data['surname'],
            'firstName': data['firstName'],
            'middleName': data['middleName'],
            'suffix': data['suffix'],
            'phone': data['contactNumber'],
            'email': data['email'],
            'address': data['address'],
            'guestStatus': self._map_guest_status(guest_status),
            'birthdate': data['birthdate'],
            'dateOfBaptism': date_of_baptism,
            'date': submission_date,
            'infoRequested': self._process_interests(data.get('interests', {})),
            'department': mapped_department,
            'prayerRequest': data.get('prayerRequest', ''),
            'submittedAt': datetime.utcnow(),
            'status': 'active'
        }
        
        # Debug logging
        import logging
        logger = logging.getLogger(__name__)
        logger.info(f"Creating document with department_code='{department_code}', mapped_department='{mapped_department}'")
        logger.info(f"Full document: {document}")
        
        result = self.collection.insert_one(document)
        return str(result.inserted_id) if result.inserted_id else None
    
    def find_all(self, query=None, page=1, limit=10, sort_by='submittedAt', sort_order=-1):
        """Find all submissions with pagination"""
        if query is None:
            query = {'status': 'active'}
        
        skip = (page - 1) * limit
        
        cursor = self.collection.find(query).sort(sort_by, sort_order).skip(skip).limit(limit)
        submissions = list(cursor)
        
        # Convert ObjectId to string
        for submission in submissions:
            submission['id'] = str(submission['_id'])
            del submission['_id']
            if 'submittedAt' in submission:
                submission['submittedAt'] = submission['submittedAt'].isoformat()
        
        total_count = self.collection.count_documents(query)
        
        return {
            'data': submissions,
            'total': total_count,
            'page': page,
            'limit': limit,
            'pages': (total_count + limit - 1) // limit
        }
    
    def find_by_id(self, submission_id):
        """Find submission by ID"""
        try:
            submission = self.collection.find_one({'_id': ObjectId(submission_id)})
            if submission:
                submission['id'] = str(submission['_id'])
                del submission['_id']
                if 'submittedAt' in submission:
                    submission['submittedAt'] = submission['submittedAt'].isoformat()
            return submission
        except Exception:
            return None
    
    def update(self, submission_id, data):
        """Update submission"""
        try:
            result = self.collection.update_one(
                {'_id': ObjectId(submission_id)},
                {'$set': {**data, 'updatedAt': datetime.utcnow()}}
            )
            return result.modified_count > 0
        except Exception:
            return False
    
    def delete(self, submission_id):
        """Soft delete submission"""
        try:
            result = self.collection.update_one(
                {'_id': ObjectId(submission_id)},
                {'$set': {'status': 'deleted', 'deletedAt': datetime.utcnow()}}
            )
            return result.modified_count > 0
        except Exception:
            return False
    
    def get_stats(self):
        """Get statistics"""
        pipeline = [
            {'$match': {'status': 'active'}},
            {'$group': {
                '_id': None,
                'total': {'$sum': 1},
                'firstTimeGuests': {
                    '$sum': {'$cond': [{'$eq': ['$guestStatus', '1st Time Guest']}, 1, 0]}
                },
                'regularAttenders': {
                    '$sum': {'$cond': [{'$eq': ['$guestStatus', 'Regular Attender']}, 1, 0]}
                },
                'prayerRequests': {
                    '$sum': {'$cond': [{'$ne': ['$prayerRequest', '']}, 1, 0]}
                }
            }}
        ]
        
        result = list(self.collection.aggregate(pipeline))
        if result:
            stats = result[0]
            return {
                'totalSubmissions': stats.get('total', 0),
                'firstTimeGuests': stats.get('firstTimeGuests', 0),
                'regularAttenders': stats.get('regularAttenders', 0),
                'prayerRequests': stats.get('prayerRequests', 0)
            }
        
        return {
            'totalSubmissions': 0,
            'firstTimeGuests': 0,
            'regularAttenders': 0,
            'prayerRequests': 0
        }
    
    def _map_guest_status(self, status):
        """Map guest status to readable format"""
        status_map = {
            'first-time': '1st Time Guest',
            'regular': 'Regular Attender'
        }
        return status_map.get(status, status)
    
    def _process_interests(self, interests):
        """Process interests data"""
        selected_interests = []
        
        if interests.get('christian', False):
            selected_interests.append('Becoming a Christian')
        if interests.get('volunteer', False):
            selected_interests.append('Volunteer')
        if interests.get('member', False):
            selected_interests.append('Small Group')
        if interests.get('baptism', False):
            selected_interests.append('Baptism & Counseling')
        
        return selected_interests
    
    def _map_department(self, department):
        """Map department code to readable format"""
        department_map = {
            'amd': "Apostolic Men's Department (AMD)",
            'lmd': 'Ladies Ministries Department (LMD)',
            'ymd': 'Youth Ministries Department (YMD)'
        }
        return department_map.get(department, '')