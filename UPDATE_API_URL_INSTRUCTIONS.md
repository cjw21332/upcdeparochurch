# IMPORTANT: Update API URL After Render Deployment

After you deploy your backend to Render, you'll get a URL like:
`https://upc-deparo-backend-xyz123.onrender.com`

## You MUST update this URL in your frontend code:

### File to Update: `src/services/api.ts`

Find these lines:
```typescript
const API_BASE_URL = import.meta.env.PROD 
  ? 'https://upc-deparo-backend.onrender.com/api'  // Replace with your actual Render URL
  : 'http://localhost:5000/api';
```

And in the healthCheck function:
```typescript
const baseUrl = import.meta.env.PROD 
  ? 'https://upc-deparo-backend.onrender.com'  // Replace with your actual Render URL
  : 'http://localhost:5000';
```

### Replace with your actual Render URL:
1. Copy your Render app URL (without `/api` at the end)
2. Replace both instances in the file
3. Commit and push to GitHub
4. Netlify will automatically redeploy

### Example:
If your Render URL is `https://upc-deparo-backend-abc123.onrender.com`, then update to:
```typescript
const API_BASE_URL = import.meta.env.PROD 
  ? 'https://upc-deparo-backend-abc123.onrender.com/api'
  : 'http://localhost:5000/api';
```

This step is CRITICAL for your frontend to communicate with your backend!