# Vercel Deployment Guide for Crackers E-commerce Backend

## 🚀 Quick Deployment Steps

### 1. Prepare Your Project
Your project is already configured for Vercel deployment with the following files:
- `vercel.json` - Vercel configuration
- Updated `package.json` with Vercel scripts
- Updated `index.js` with Vercel-compatible settings

### 2. Set Up MongoDB Atlas (Recommended for Production)

1. **Create MongoDB Atlas Account**
   - Go to [MongoDB Atlas](https://www.mongodb.com/atlas)
   - Sign up for a free account
   - Create a new cluster

2. **Configure Database**
   - Create a database user with read/write permissions
   - Get your connection string
   - Add your IP address to the whitelist (or use 0.0.0.0/0 for all IPs)

3. **Connection String Format**
   ```
   mongodb+srv://username:password@cluster.mongodb.net/crackers_db?retryWrites=true&w=majority
   ```

### 3. Deploy to Vercel

#### Option A: Using Vercel CLI
```bash
# Install Vercel CLI
npm i -g vercel

# Login to Vercel
vercel login

# Deploy
vercel

# Follow the prompts:
# - Set up and deploy? Y
# - Which scope? Select your account
# - Link to existing project? N
# - Project name? crackers-backend (or your preferred name)
# - Directory? ./ (current directory)
```

#### Option B: Using Vercel Dashboard
1. Go to [Vercel Dashboard](https://vercel.com/dashboard)
2. Click "New Project"
3. Import your GitHub repository
4. Configure environment variables (see below)
5. Deploy

### 4. Configure Environment Variables

In your Vercel dashboard, go to your project settings and add these environment variables:

#### Required Variables:
```
MONGODB_URI=mongodb+srv://username:password@cluster.mongodb.net/crackers_db?retryWrites=true&w=majority
JWT_SECRET=your-super-secret-jwt-key-minimum-32-characters
NODE_ENV=production
```

#### Optional Variables:
```
FRONTEND_URL=https://your-frontend-domain.vercel.app
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX_REQUESTS=100
```

### 5. Update CORS Configuration

After deployment, update the CORS origins in `index.js`:

```javascript
app.use(cors({
  origin: process.env.NODE_ENV === 'production' 
    ? [process.env.FRONTEND_URL, 'https://your-frontend-domain.com']
    : ['http://localhost:3000', 'http://localhost:3001', 'http://localhost:5173'],
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));
```

## 🔧 Configuration Files

### vercel.json
```json
{
  "version": 2,
  "builds": [
    {
      "src": "index.js",
      "use": "@vercel/node"
    }
  ],
  "routes": [
    {
      "src": "/(.*)",
      "dest": "/index.js"
    }
  ],
  "env": {
    "NODE_ENV": "production"
  }
}
```

### package.json Updates
```json
{
  "scripts": {
    "start": "node index.js",
    "build": "echo 'No build step required'",
    "vercel-build": "echo 'Vercel build completed'"
  },
  "engines": {
    "node": ">=18.0.0"
  }
}
```

## 🌐 API Endpoints After Deployment

Your API will be available at:
```
https://your-app-name.vercel.app
```

### Test Your Deployment:
```bash
# Health check
curl https://your-app-name.vercel.app/health

# API info
curl https://your-app-name.vercel.app/

# Test registration
curl -X POST https://your-app-name.vercel.app/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "username": "testuser",
    "password": "password123",
    "role": "customer",
    "accountInfo": {
      "firstName": "Test",
      "lastName": "User",
      "mobileNumber": "+919876543210"
    }
  }'
```

## 🔒 Security Considerations

### 1. Environment Variables
- Never commit sensitive data to your repository
- Use Vercel's environment variable system
- Rotate JWT secrets regularly

### 2. MongoDB Security
- Use MongoDB Atlas with proper authentication
- Enable network access controls
- Use strong passwords

### 3. CORS Configuration
- Only allow trusted frontend domains
- Avoid using wildcard (*) in production

### 4. Rate Limiting
- Already configured in the code
- Adjust limits based on your needs

## 📊 Monitoring and Logs

### Vercel Dashboard
- View deployment logs
- Monitor function execution
- Check error rates

### MongoDB Atlas
- Monitor database performance
- Set up alerts for connection issues
- Track query performance

## 🔄 Continuous Deployment

### GitHub Integration
1. Connect your GitHub repository to Vercel
2. Every push to main branch triggers deployment
3. Preview deployments for pull requests

### Environment Variables per Branch
- Set different environment variables for different branches
- Use preview deployments for testing

## 🐛 Troubleshooting

### Common Issues:

1. **MongoDB Connection Error**
   - Check connection string format
   - Verify network access in MongoDB Atlas
   - Ensure database user has correct permissions

2. **CORS Errors**
   - Update CORS origins in code
   - Check frontend URL configuration
   - Verify environment variables

3. **JWT Errors**
   - Ensure JWT_SECRET is set
   - Check token format in requests
   - Verify token expiration

4. **Rate Limiting**
   - Check rate limit configuration
   - Monitor request frequency
   - Adjust limits if needed

### Debug Commands:
```bash
# Check Vercel logs
vercel logs

# Check function logs
vercel logs --function=index

# Redeploy with debug info
vercel --debug
```

## 📈 Performance Optimization

### 1. Database Optimization
- Use MongoDB indexes
- Optimize queries
- Use connection pooling

### 2. Caching
- Implement Redis for session storage
- Cache frequently accessed data
- Use CDN for static assets

### 3. Code Optimization
- Minimize bundle size
- Use async/await properly
- Implement proper error handling

## 🔗 Frontend Integration

### Update Frontend API Base URL:
```javascript
// Development
const API_BASE_URL = 'http://localhost:5000';

// Production
const API_BASE_URL = 'https://your-app-name.vercel.app';
```

### Environment-based Configuration:
```javascript
const API_BASE_URL = process.env.NODE_ENV === 'production' 
  ? 'https://your-app-name.vercel.app'
  : 'http://localhost:5000';
```

## 📝 Post-Deployment Checklist

- [ ] Test all API endpoints
- [ ] Verify MongoDB connection
- [ ] Check CORS configuration
- [ ] Test authentication flow
- [ ] Verify environment variables
- [ ] Monitor error logs
- [ ] Set up monitoring alerts
- [ ] Update frontend API URLs
- [ ] Test rate limiting
- [ ] Verify security headers

## 🆘 Support

If you encounter issues:
1. Check Vercel deployment logs
2. Verify environment variables
3. Test locally with production settings
4. Check MongoDB Atlas status
5. Review CORS configuration

Your Crackers E-commerce Backend is now ready for production deployment on Vercel! 🚀
