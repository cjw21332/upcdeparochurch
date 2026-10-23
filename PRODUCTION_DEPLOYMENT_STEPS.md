# Step-by-Step Production Deployment Guide

## Prerequisites
- GitHub account with your code repository
- Netlify account (already have: upcdeparochurch.netlify.app)
- Render account (free tier is fine)
- MongoDB Atlas database (already configured)

## Step 1: Deploy Backend to Render

### 1.1 Create Render Account
1. Go to [render.com](https://render.com)
2. Sign up with your GitHub account
3. Authorize Render to access your repositories

### 1.2 Create New Web Service
1. Click "New +" button in Render dashboard
2. Select "Web Service"
3. Connect your GitHub repository
4. Configure the service:
   - **Name**: `upc-deparo-backend`
   - **Environment**: `Python 3`
   - **Region**: Choose closest to your users
   - **Branch**: `main` (or your default branch)
   - **Root Directory**: `backend` (important!)
   - **Build Command**: `pip install -r requirements.txt`
   - **Start Command**: use the Gunicorn command in `backend/render.yaml`.
   - **Required security setup**: follow [backend/SECURITY_DEPLOYMENT.md](backend/SECURITY_DEPLOYMENT.md) for the new server password hash, signing secret and shared Redis before deploying.

### 1.3 Set Environment Variables in Render
In the Render dashboard, go to Environment tab and add:

```
MONGODB_URI=
DATABASE_NAME=upc_deparo_church
COLLECTION_NAME=form_submissions
DEBUG=False
PORT=10000
CORS_ORIGINS=https://upcdeparochurch.netlify.app
```

### 1.4 Deploy Backend
1. Click "Create Web Service"
2. Wait for deployment to complete (5-10 minutes)
3. Note your backend URL: `https://upc-deparo-backend.onrender.com`

## Step 2: Update Frontend Configuration

### 2.1 Update API Service
1. Open `src/services/api.ts`
2. Replace the Render URL placeholder with your actual URL:
   ```typescript
   const API_BASE_URL = import.meta.env.PROD 
     ? 'https://YOUR-ACTUAL-RENDER-URL.onrender.com/api'  // Replace this
     : 'http://localhost:5000/api';
   ```

### 2.2 Test Backend Connection
1. Visit your Render URL in browser
2. You should see: `{"status":"success","message":"UPC Deparo Church Backend API is running"...}`

## Step 3: Configure MongoDB Atlas for Production

### 3.1 Update Network Access
1. Go to MongoDB Atlas dashboard
2. Navigate to "Network Access"
3. Add IP Address: `0.0.0.0/0` (Allow access from anywhere)
4. This allows Render servers to connect to your database

### 3.2 Verify Database Connection
1. Check Render logs to ensure MongoDB connection is successful
2. Look for "✅ Successfully connected to MongoDB Atlas!" message

## Step 4: Deploy Frontend to Netlify

### 4.1 Update Netlify Site
1. Go to your Netlify dashboard
2. Find your site: `upcdeparochurch.netlify.app`
3. Go to "Site settings" → "Build & deploy"
4. Update build settings if needed:
   - **Build command**: `npm run build`
   - **Publish directory**: `dist`

### 4.2 Deploy Updated Code
1. Push your updated code to GitHub
2. Netlify will automatically rebuild and deploy
3. Or manually trigger deploy in Netlify dashboard

## Step 5: Final Configuration and Testing

### 5.1 Update Backend CORS
1. In Render dashboard, update `CORS_ORIGINS` environment variable
2. Make sure it includes your Netlify URL: `https://upcdeparochurch.netlify.app`
3. Restart the service after updating environment variables

### 5.2 Test Complete System
1. Visit `https://upcdeparochurch.netlify.app`
2. Fill out and submit the contact form
3. Check if submission is successful
4. Test admin dashboard at `/admin`
5. Verify data appears in MongoDB Atlas

### 5.3 Test Admin Dashboard
1. Go to `https://upcdeparochurch.netlify.app/admin`
2. Enter the new admin password whose hash you configured as `ADMIN_PASSWORD_HASH` on the backend.
3. Verify all features work:
   - View submissions
   - Filter and search
   - Export CSV
   - Statistics display

## Step 6: Monitor and Troubleshoot

### 6.1 Check Render Logs
1. In Render dashboard, go to "Logs" tab
2. Monitor for any errors or issues
3. Check for successful database connections

### 6.2 Common Issues and Solutions

**CORS Errors:**
- Verify `CORS_ORIGINS` includes your Netlify URL
- Check that both HTTP and HTTPS are handled

**Database Connection Issues:**
- Verify MongoDB Atlas allows connections from `0.0.0.0/0`
- Check MongoDB URI is correct in environment variables

**Cold Start Delays:**
- Render free tier has cold starts (15-30 seconds)
- First request after inactivity may be slow

**Form Submission Failures:**
- Check network tab in browser developer tools
- Verify API endpoints are responding correctly

## Step 7: Production URLs

After successful deployment:
- **Frontend**: https://upcdeparochurch.netlify.app
- **Backend**: https://your-render-app-name.onrender.com
- **Admin**: https://upcdeparochurch.netlify.app/admin
- **Database**: MongoDB Atlas (cloud hosted)

## Important Notes

1. **Free Tier Limitations:**
   - Render: May sleep after 15 minutes of inactivity
   - MongoDB Atlas: 512MB storage limit
   - Netlify: 100GB bandwidth per month

2. **Security:**
   - All connections use HTTPS in production
   - Database credentials are in environment variables
   - CORS is properly configured

3. **Monitoring:**
   - Check Render logs regularly
   - Monitor MongoDB Atlas usage
   - Set up alerts if needed

4. **Backup:**
   - MongoDB Atlas provides automatic backups
   - Keep your code in version control (GitHub)

## Success Checklist

- [ ] Backend deployed to Render successfully
- [ ] Environment variables configured correctly
- [ ] MongoDB Atlas allows connections from anywhere
- [ ] Frontend updated with production API URL
- [ ] Frontend deployed to Netlify
- [ ] Form submission works end-to-end
- [ ] Admin dashboard accessible and functional
- [ ] Data appears in MongoDB Atlas
- [ ] All features tested and working

Your system should now be fully functional in production!
