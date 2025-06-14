# UPC Deparo Church Backend API

Flask + MongoDB Atlas backend for the UPC Deparo Church connection form website.

## 🚀 Features

- **MongoDB Atlas Integration**: Cloud-based database with automatic scaling
- **Production Ready**: Configured for deployment on Railway, Render, Heroku
- **Enhanced Security**: Input validation, CORS protection, error handling
- **Comprehensive Logging**: Detailed logging for monitoring and debugging
- **Health Monitoring**: Health check endpoints with database status
- **Statistics API**: Real-time analytics and reporting
- **Graceful Shutdown**: Proper resource cleanup

## 📋 Setup Instructions

### 1. Install Dependencies
```bash
cd backend
pip install -r requirements.txt
```

### 2. Environment Configuration
```bash
cp .env.example .env
# Edit .env with your MongoDB Atlas connection details
```

### 3. MongoDB Atlas Setup
1. Create account at [MongoDB Atlas](https://www.mongodb.com/atlas)
2. Create a new cluster
3. Create a database user
4. Get your connection string
5. Update `MONGODB_URI` in `.env` file

### 4. Run the Server
```bash
# Development
python app.py

# Or with Flask CLI
flask run

# Production (with Gunicorn)
gunicorn wsgi:app
```

## 🌐 API Endpoints

### POST /api/invite
Submit a new church invitation form.

**Request Body:**
```json
{
  "name": "John Doe",
  "phone": "0917-123-4567",
  "email": "john@example.com",
  "address": "Caloocan City",
  "visitorType": "1st Time Guest",
  "infoInterests": ["Becoming a Christian"],
  "prayerRequest": "Please pray for my family."
}
```

**Response:**
```json
{
  "success": true,
  "message": "Form submitted successfully. God bless you!",
  "data": {
    "name": "John Doe",
    "email": "john@example.com",
    "submitted_at": "2024-01-15T10:30:00.000Z"
  }
}
```

### GET /api/health
Comprehensive health check endpoint.

**Response:**
```json
{
  "status": "healthy",
  "message": "Backend is running",
  "timestamp": "2024-01-15T10:30:00.000Z",
  "version": "1.0.0",
  "environment": "production",
  "database": "connected",
  "database_name": "upc_deparo_church",
  "stats": {
    "total_invitations": 150,
    "month_count": 25
  }
}
```

### GET /api/invitations
Get all invitations with pagination and filtering (admin endpoint).

**Query Parameters:**
- `limit`: Number of records to return (default: 100, max: 1000)
- `skip`: Number of records to skip for pagination (default: 0)
- `visitor_type`: Filter by visitor type
- `status`: Filter by status

### GET /api/stats
Get comprehensive invitation statistics.

## 🗄️ Database Schema

### Collection: invitations
```json
{
  "_id": "ObjectId",
  "name": "string",
  "phone": "string", 
  "email": "string",
  "address": "string",
  "visitorType": "string",
  "infoInterests": ["string"],
  "prayerRequest": "string",
  "created_at": "datetime",
  "updated_at": "datetime",
  "status": "string",
  "source": "string",
  "ip_address": "string",
  "user_agent": "string"
}
```

## 🚀 Deployment

### Railway
1. Connect your GitHub repository
2. Add environment variables:
   - `MONGODB_URI`: Your MongoDB Atlas connection string
   - `DATABASE_NAME`: upc_deparo_church
   - `FLASK_SECRET_KEY`: A secure secret key
   - `FLASK_ENV`: production
   - `CORS_ORIGINS`: Your frontend domain(s)
3. Deploy automatically

### Render
1. Connect your GitHub repository
2. Set build command: `pip install -r requirements.txt`
3. Set start command: `gunicorn wsgi:app`
4. Add environment variables (same as Railway)

### Heroku
1. Install Heroku CLI
2. Create new app: `heroku create your-app-name`
3. Add environment variables: `heroku config:set MONGODB_URI=your-connection-string`
4. Deploy: `git push heroku main`

## 🔧 Environment Variables

| Variable | Description | Required | Default |
|----------|-------------|----------|---------|
| `MONGODB_URI` | MongoDB Atlas connection string | Yes | - |
| `DATABASE_NAME` | Database name | No | upc_deparo_church |
| `FLASK_SECRET_KEY` | Flask secret key | Yes | - |
| `FLASK_ENV` | Environment (development/production) | No | development |
| `CORS_ORIGINS` | Allowed CORS origins (comma-separated) | No | localhost:5173 |
| `PORT` | Server port | No | 5000 |

## 🔍 Monitoring & Logging

The application includes comprehensive logging:
- Request/response logging
- Database operation logging
- Error tracking with stack traces
- Performance monitoring

Logs are written to:
- Console (development)
- File `app.log` (production)

## 🛡️ Security Features

- Input validation and sanitization
- CORS protection
- Rate limiting ready (can be added)
- SQL injection prevention (NoSQL)
- XSS protection through input validation
- Error message sanitization

## 🧪 Testing

```bash
# Test database connection
python db.py

# Test API endpoints
curl http://localhost:5000/api/health
```

## 📊 Performance

- Connection pooling for MongoDB
- Indexed database queries
- Efficient pagination
- Graceful error handling
- Resource cleanup on shutdown

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Test thoroughly
5. Submit a pull request

## 📞 Support

For technical support or questions about the UPC Deparo Church backend:
- Check the logs for detailed error information
- Verify MongoDB Atlas connection
- Ensure all environment variables are set correctly

---

**UPC Deparo Church - The Whole Gospel, To the Whole World, By the Whole Church**