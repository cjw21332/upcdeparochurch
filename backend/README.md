# UPC Deparo Church Backend API

This is the backend API for the UPC Deparo Church form submission system. It's built with Flask and uses MongoDB Atlas for data storage.

## Features

- ✅ Form submission handling
- ✅ MongoDB Atlas integration
- ✅ Data validation
- ✅ Admin dashboard API endpoints
- ✅ Statistics and analytics
- ✅ CORS support for frontend integration
- ✅ Error handling and logging

## Prerequisites

- Python 3.8 or higher
- MongoDB Atlas account (already configured)
- pip (Python package installer)

## Installation

1. Navigate to the backend directory:
```bash
cd backend
```

2. Install required packages:
```bash
pip install -r requirements.txt
```

## Configuration

The backend is pre-configured to connect to your MongoDB Atlas cluster:
- **Database**: `upc_deparo_church`
- **Collection**: `form_submissions`
- **Connection String**: Already configured in the code

## Running the Server

### Development Mode
```bash
python run.py
```

### Production Mode
```bash
gunicorn -w 4 -b 0.0.0.0:5000 app:app
```

The server will start on `http://localhost:5000`

## API Endpoints

### Health Check
- **GET** `/` - Check if the API is running

### Form Submission
- **POST** `/api/submit-form` - Submit a new form
  - Body: JSON with form data
  - Returns: Success/error response with submission ID

### Admin Dashboard
- **GET** `/api/submissions` - Get all submissions (with pagination and filtering)
- **GET** `/api/submissions/<id>` - Get specific submission
- **DELETE** `/api/submissions/<id>` - Delete submission (soft delete)
- **GET** `/api/stats` - Get statistics for dashboard

## Data Structure

Form submissions are stored with the following structure:
```json
{
  "name": "Surname, FirstName MiddleName",
  "surname": "Surname",
  "firstName": "FirstName", 
  "middleName": "MiddleName",
  "suffix": "Suffix",
  "phone": "09XXXXXXXXX",
  "email": "email@example.com",
  "address": "Complete address",
  "guestStatus": "1st Time Guest" | "Regular Attender",
  "birthdate": "MM/DD/YYYY",
  "date": "YYYY-MM-DD",
  "infoRequested": ["Becoming a Christian", "Volunteer", ...],
  "prayerRequest": "Prayer request text",
  "submittedAt": "2025-01-15T10:30:00.000Z",
  "status": "active"
}
```

## Environment Variables

Create a `.env` file with:
```
MONGODB_URI=mongodb+srv://waletcharlesjames3:1flMCvCshwfRLv8F@cluster0.iwir26l.mongodb.net/?retryWrites=true&w=majority&appName=Cluster0
DATABASE_NAME=upc_deparo_church
COLLECTION_NAME=form_submissions
DEBUG=True
PORT=5000
```

## Error Handling

The API includes comprehensive error handling:
- Input validation
- Database connection errors
- Missing data errors
- Server errors with proper HTTP status codes

## Logging

All operations are logged with timestamps and error details for debugging and monitoring.

## Security Features

- CORS configuration for frontend integration
- Input validation and sanitization
- Soft delete for data preservation
- Environment variable configuration for sensitive data

## Testing the API

You can test the API using curl or any HTTP client:

```bash
# Health check
curl http://localhost:5000/

# Submit form (example)
curl -X POST http://localhost:5000/api/submit-form \
  -H "Content-Type: application/json" \
  -d '{
    "surname": "Dela Cruz",
    "firstName": "Juan",
    "middleName": "Miguel",
    "suffix": "N/A",
    "address": "123 Main St, City",
    "birthdate": "01/15/1990",
    "contactNumber": "09123456789",
    "email": "juan@example.com",
    "date": "2025-01-15",
    "guestStatus": "first-time",
    "interests": {
      "christian": true,
      "volunteer": false,
      "member": false,
      "baptism": false
    },
    "prayerRequest": "Please pray for my family"
  }'

# Get submissions
curl http://localhost:5000/api/submissions

# Get statistics
curl http://localhost:5000/api/stats
```

## Deployment

For production deployment, consider:
- Using a production WSGI server like Gunicorn
- Setting up proper environment variables
- Configuring logging for production
- Setting up monitoring and health checks