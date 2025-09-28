# EduTrack+ Deployment Guide

## 🚀 Production Deployment Steps

### 1. Backend Deployment (Heroku/Railway/Render)

#### Using Heroku:
```bash
# Install Heroku CLI
npm install -g heroku

# Login to Heroku
heroku login

# Create Heroku app
heroku create edutrack-plus-backend

# Add MongoDB addon
heroku addons:create mongolab:sandbox

# Set environment variables
heroku config:set NODE_ENV=production
heroku config:set JWT_SECRET=your-production-jwt-secret-here-minimum-32-characters
heroku config:set JWT_REFRESH_SECRET=your-production-refresh-secret-here-minimum-32-characters
heroku config:set FRONTEND_URL=https://your-frontend-domain.com

# Deploy
git add .
git commit -m "Deploy backend"
git push heroku main

# Seed database
heroku run npm run seed
```

#### Using Railway:
```bash
# Install Railway CLI
npm install -g @railway/cli

# Login and deploy
railway login
railway init
railway up

# Set environment variables in Railway dashboard
# Deploy will happen automatically
```

### 2. Frontend Deployment (Netlify/Vercel)

#### Using Netlify:
1. Connect GitHub repository
2. Set build command: `npm run build` (if using build process)
3. Set publish directory: `./`
4. Add environment variables in Netlify dashboard
5. Update API base URL in `js/api.js`

#### Using Vercel:
```bash
# Install Vercel CLI
npm install -g vercel

# Deploy
vercel

# Set environment variables in Vercel dashboard
```

### 3. Database Setup (MongoDB Atlas)

```bash
# Create MongoDB Atlas cluster
# 1. Go to cloud.mongodb.com
# 2. Create free cluster
# 3. Create database user
# 4. Whitelist IP addresses
# 5. Get connection string
# 6. Update MONGODB_URI in backend
```

### 4. Environment Configuration

#### Backend (.env):
```env
NODE_ENV=production
PORT=5000
MONGODB_URI=mongodb+srv://username:password@cluster.mongodb.net/edutrackplus
JWT_SECRET=your-super-secure-production-jwt-secret-minimum-32-characters
JWT_REFRESH_SECRET=your-super-secure-production-refresh-secret-minimum-32-characters
FRONTEND_URL=https://your-frontend-domain.com
INSTITUTION_NAME=Your Institution Name
```

#### Frontend (js/api.js):
```javascript
constructor() {
    // Update for production
    this.baseURL = 'https://your-backend-domain.com/api';
    // ... rest of constructor
}
```

## 🔧 Local Development Setup

### Prerequisites
- Node.js 16+ 
- MongoDB 4.4+ (or MongoDB Atlas)
- Git

### Backend Setup
```bash
cd backend
npm install
cp .env.example .env
# Edit .env with your configuration
npm run seed    # Initialize with sample data
npm run dev     # Start development server
```

### Frontend Setup
```bash
# Serve frontend with local server
# Using Python
python -m http.server 8000

# Using Node.js
npx http-server -p 8000

# Using Live Server extension in VS Code
# Right-click index.html -> Open with Live Server
```

### Database Setup (Local MongoDB)
```bash
# Install MongoDB locally
# Windows: Download from mongodb.com
# macOS: brew install mongodb/brew/mongodb-community
# Ubuntu: sudo apt install mongodb

# Start MongoDB service
# Windows: Start MongoDB service from Services
# macOS/Linux: sudo systemctl start mongod

# Seed database
cd backend
npm run seed
```

## 📱 Mobile App (Optional PWA)

### Progressive Web App Setup
Add to `index.html`:
```html
<link rel="manifest" href="manifest.json">
<meta name="theme-color" content="#2563eb">
```

Create `manifest.json`:
```json
{
  "name": "EduTrack+ Attendance System",
  "short_name": "EduTrack+",
  "start_url": "/",
  "display": "standalone",
  "background_color": "#ffffff",
  "theme_color": "#2563eb",
  "icons": [
    {
      "src": "icon-192.png",
      "sizes": "192x192",
      "type": "image/png"
    },
    {
      "src": "icon-512.png",
      "sizes": "512x512",
      "type": "image/png"
    }
  ]
}
```

## 🛡️ Security Checklist

### Backend Security
- ✅ JWT tokens with expiration
- ✅ Rate limiting implemented
- ✅ Input validation and sanitization
- ✅ CORS configured for production
- ✅ Helmet security headers
- ✅ MongoDB injection prevention
- ✅ Environment variables for secrets
- ✅ HTTPS in production

### Frontend Security
- ✅ XSS prevention in input handling
- ✅ Secure token storage
- ✅ API endpoint validation
- ✅ HTTPS enforcement
- ✅ Content Security Policy

## 📊 Monitoring & Logging

### Backend Monitoring
```javascript
// Add to server.js for production logging
if (process.env.NODE_ENV === 'production') {
    app.use(morgan('combined'));
    
    // Error logging service (optional)
    // app.use(Sentry.Handlers.errorHandler());
}
```

### Performance Monitoring
- Use New Relic, DataDog, or similar
- Monitor API response times
- Track error rates
- Monitor database performance

## 🚀 CI/CD Pipeline (GitHub Actions)

Create `.github/workflows/deploy.yml`:
```yaml
name: Deploy to Production

on:
  push:
    branches: [ main ]

jobs:
  deploy-backend:
    runs-on: ubuntu-latest
    steps:
    - uses: actions/checkout@v2
    - name: Setup Node.js
      uses: actions/setup-node@v2
      with:
        node-version: '16'
    - name: Install dependencies
      run: |
        cd backend
        npm ci
    - name: Run tests
      run: |
        cd backend
        npm test
    - name: Deploy to Heroku
      uses: akhileshns/heroku-deploy@v3.12.12
      with:
        heroku_api_key: ${{secrets.HEROKU_API_KEY}}
        heroku_app_name: "your-app-name"
        heroku_email: "your-email@example.com"
        appdir: "backend"

  deploy-frontend:
    runs-on: ubuntu-latest
    steps:
    - uses: actions/checkout@v2
    - name: Deploy to Netlify
      uses: nwtgck/actions-netlify@v1.2
      with:
        publish-dir: './'
        production-branch: main
        github-token: ${{ secrets.GITHUB_TOKEN }}
        deploy-message: "Deploy from GitHub Actions"
      env:
        NETLIFY_AUTH_TOKEN: ${{ secrets.NETLIFY_AUTH_TOKEN }}
        NETLIFY_SITE_ID: ${{ secrets.NETLIFY_SITE_ID }}
```

## 📚 Post-Deployment Steps

1. **Test all features in production**
   - User registration and login
   - QR code generation and scanning
   - Attendance marking and tracking
   - Reports generation
   - Admin panel functionality

2. **Set up monitoring alerts**
   - Server downtime
   - High error rates
   - Database connection issues

3. **Configure backups**
   - Database backups (MongoDB Atlas handles this)
   - Code repository backups

4. **Documentation updates**
   - Update API documentation with production URLs
   - Create user guides
   - Admin setup instructions

5. **Performance optimization**
   - Enable compression
   - Set up CDN for static assets
   - Database indexing
   - Caching strategies

## 🔄 Maintenance & Updates

### Regular Tasks
- Monitor server logs weekly
- Update dependencies monthly
- Database cleanup (old sessions, expired tokens)
- Security updates as needed
- Performance monitoring

### Backup Strategy
- Daily database backups
- Weekly full system backups
- Test restore procedures monthly

## 📞 Support & Troubleshooting

### Common Issues
1. **Database connection errors**
   - Check MongoDB Atlas IP whitelist
   - Verify connection string
   - Check network connectivity

2. **JWT token errors**
   - Verify JWT secrets are set
   - Check token expiration
   - Ensure clock synchronization

3. **CORS errors**
   - Update FRONTEND_URL in backend
   - Check CORS configuration
   - Verify domain spelling

### Support Contacts
- Technical Issues: Contact your development team
- Database Issues: MongoDB Atlas support
- Hosting Issues: Your hosting provider support

---

**🎉 Congratulations! Your EduTrack+ application is now ready for production use!**