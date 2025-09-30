import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import dotenv from 'dotenv';
import connectDB from './config/database.js';
import authRoutes from './routes/auth.js';
import marathonRoutes from './routes/marathons.js';
import registrationRoutes from './routes/registrations.js';
import { errorHandler } from './middleware/errorHandler.js';

// Load environment variables
dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

// Connect to MongoDB
connectDB();

// Security middleware
app.use(helmet());

// Rate limiting
// const limiter = rateLimit({
//   windowMs: 15 * 60 * 1000, // 15 minutes
//   max: 100, // limit each IP to 100 requests per windowMs
//   message: 'Too many requests from this IP, please try again later.',
// });
// app.use(limiter);

// CORS configuration
const allowedOrigins = [
  process.env.FRONTEND_URL_1,
  process.env.FRONTEND_URL_2,
  process.env.FRONTEND_URL_3,
  process.env.FRONTEND_PROD_URL,
].filter(Boolean); // Remove undefined values

app.use(cors({
  origin: allowedOrigins,
  credentials: true,
}));

// Body parsing middleware with error handling
app.use(express.json({ 
  limit: '10mb',
  type: 'application/json'
}));
app.use(express.urlencoded({ extended: true }));

// Debug middleware for requests
app.use((req, res, next) => {
  if (req.path.includes('/auth/')) {
    console.log(`🔍 ${req.method} ${req.path}`);
    console.log('Content-Type:', req.headers['content-type']);
    console.log('Body length:', JSON.stringify(req.body).length);
  }
  next();
});

// JSON parsing error handler
app.use((error, req, res, next) => {
  if (error instanceof SyntaxError && error.status === 400 && 'body' in error) {
    console.error('❌ JSON Parse Error:', error.message);
    console.error('Raw body:', error.body);
    return res.status(400).json({
      success: false,
      message: 'Invalid JSON format',
      error: error.message
    });
  }
  next();
});

// Routes
app.get('/', (req, res) => {
  res.json({
    message: 'Marathon Management System API',
    version: '1.0.0',
    status: 'running',
  });
});

// HTML API Documentation Route
app.get('/docs', (req, res) => {
  const html = `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Marathon Management API Documentation</title>
    <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; line-height: 1.6; color: #333; background: #f5f7fa; }
        .container { max-width: 1200px; margin: 0 auto; padding: 20px; }
        .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 2rem; border-radius: 10px; margin-bottom: 2rem; text-align: center; }
        .header h1 { font-size: 2.5rem; margin-bottom: 0.5rem; }
        .header p { font-size: 1.1rem; opacity: 0.9; }
        .section { background: white; border-radius: 10px; padding: 1.5rem; margin-bottom: 1.5rem; box-shadow: 0 2px 10px rgba(0,0,0,0.1); }
        .section h2 { color: #4a5568; border-bottom: 2px solid #e2e8f0; padding-bottom: 0.5rem; margin-bottom: 1rem; }
        .endpoint { background: #f8fafc; border-left: 4px solid #4299e1; padding: 1rem; margin-bottom: 1rem; border-radius: 0 5px 5px 0; }
        .method { display: inline-block; padding: 0.25rem 0.75rem; border-radius: 20px; font-size: 0.8rem; font-weight: bold; margin-right: 0.5rem; }
        .get { background: #48bb78; color: white; }
        .post { background: #ed8936; color: white; }
        .put { background: #4299e1; color: white; }
        .delete { background: #f56565; color: white; }
        .auth-required { background: #ffd700; color: #333; padding: 0.2rem 0.5rem; border-radius: 15px; font-size: 0.7rem; margin-left: 0.5rem; }
        .path { font-family: 'Courier New', monospace; font-weight: bold; color: #2d3748; }
        .description { margin-top: 0.5rem; color: #4a5568; }
        .sample-data { background: #1a202c; color: #e2e8f0; padding: 1rem; border-radius: 5px; margin-top: 1rem; overflow-x: auto; }
        .sample-data pre { font-size: 0.9rem; white-space: pre-wrap; }
        .base-url { background: #e6fffa; padding: 1rem; border-radius: 5px; margin-bottom: 1rem; border-left: 4px solid #38b2ac; }
        .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 1rem; }
        .test-btn { background: #4299e1; color: white; padding: 0.5rem 1rem; border: none; border-radius: 5px; cursor: pointer; margin-top: 0.5rem; }
        .test-btn:hover { background: #3182ce; }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>🏃‍♂️ Marathon Management API</h1>
            <p>Complete REST API Documentation for Marathon Management System</p>
            <p><strong>Version:</strong> 1.0.0 | <strong>Base URL:</strong> ${req.protocol}://${req.get('host')}/api</p>
        </div>

        <div class="section">
            <div class="base-url">
                <strong>🌐 Base URL:</strong> <code>${req.protocol}://${req.get('host')}/api</code>
            </div>
            <p><strong>📋 Content-Type:</strong> application/json</p>
            <p><strong>🔐 Authentication:</strong> Bearer Token (JWT) in Authorization header</p>
        </div>

        <div class="section">
            <h2>🔐 Authentication Endpoints</h2>
            <div class="endpoint">
                <span class="method post">POST</span>
                <span class="path">/api/auth/login</span>
                <div class="description">Login with Firebase ID token</div>
                <div class="sample-data">
                    <pre>{\n  "idToken": "firebase_id_token",\n  "userData": {\n    "uid": "firebase_user_id",\n    "email": "user@example.com",\n    "displayName": "John Doe",\n    "photoURL": "https://example.com/photo.jpg"\n  }\n}</pre>
                </div>
            </div>
            
            <div class="endpoint">
                <span class="method post">POST</span>
                <span class="path">/api/auth/register</span>
                <div class="description">Register new user with Firebase ID token</div>
            </div>
            
            <div class="endpoint">
                <span class="method get">GET</span>
                <span class="path">/api/auth/verify</span>
                <span class="auth-required">🔒 Auth Required</span>
                <div class="description">Verify JWT token validity</div>
            </div>
            
            <div class="endpoint">
                <span class="method get">GET</span>
                <span class="path">/api/auth/profile</span>
                <span class="auth-required">🔒 Auth Required</span>
                <div class="description">Get current user profile</div>
            </div>
        </div>

        <div class="section">
            <h2>🏃‍♂️ Marathon Endpoints</h2>
            <div class="endpoint">
                <span class="method get">GET</span>
                <span class="path">/api/marathons</span>
                <div class="description">Get all marathons with pagination, search, and filters</div>
                <div class="description"><strong>Query Parameters:</strong> page, limit, search, distance, status</div>
            </div>
            
            <div class="endpoint">
                <span class="method get">GET</span>
                <span class="path">/api/marathons/:id</span>
                <div class="description">Get marathon by ID</div>
            </div>
            
            <div class="endpoint">
                <span class="method post">POST</span>
                <span class="path">/api/marathons</span>
                <span class="auth-required">🔒 Auth Required</span>
                <div class="description">Create new marathon</div>
                <div class="sample-data">
                    <pre>{\n  "title": "Boston Marathon 2024",\n  "image": "https://example.com/marathon.jpg",\n  "startRegistrationDate": "2024-01-01T00:00:00Z",\n  "endRegistrationDate": "2024-03-15T23:59:59Z",\n  "marathonStartDate": "2024-04-15T09:00:00Z",\n  "location": "Boston, MA",\n  "runningDistance": "full marathon",\n  "description": "Annual Boston Marathon"\n}</pre>
                </div>
            </div>
            
            <div class="endpoint">
                <span class="method put">PUT</span>
                <span class="path">/api/marathons/:id</span>
                <span class="auth-required">🔒 Auth Required</span>
                <div class="description">Update marathon (creator only)</div>
            </div>
            
            <div class="endpoint">
                <span class="method delete">DELETE</span>
                <span class="path">/api/marathons/:id</span>
                <span class="auth-required">🔒 Auth Required</span>
                <div class="description">Delete marathon (creator only)</div>
            </div>
        </div>

        <div class="section">
            <h2>📝 Registration Endpoints</h2>
            <div class="endpoint">
                <span class="method get">GET</span>
                <span class="path">/api/registrations/my-registrations</span>
                <span class="auth-required">🔒 Auth Required</span>
                <div class="description">Get current user's registrations</div>
            </div>
            
            <div class="endpoint">
                <span class="method post">POST</span>
                <span class="path">/api/registrations</span>
                <span class="auth-required">🔒 Auth Required</span>
                <div class="description">Register for a marathon</div>
                <div class="sample-data">
                    <pre>{\n  "marathonId": "marathon_object_id",\n  "firstName": "John",\n  "lastName": "Doe",\n  "email": "john@example.com",\n  "phone": "123-456-7890",\n  "additionalInfo": "Any special requirements"\n}</pre>
                </div>
            </div>
            
            <div class="endpoint">
                <span class="method get">GET</span>
                <span class="path">/api/registrations/:id</span>
                <span class="auth-required">🔒 Auth Required</span>
                <div class="description">Get registration by ID</div>
            </div>
            
            <div class="endpoint">
                <span class="method delete">DELETE</span>
                <span class="path">/api/registrations/:id</span>
                <span class="auth-required">🔒 Auth Required</span>
                <div class="description">Cancel registration</div>
            </div>
        </div>

        <div class="section">
            <h2>🧪 Testing</h2>
            <div class="grid">
                <div>
                    <h3>Quick Test Links:</h3>
                    <p><a href="${req.protocol}://${req.get('host')}/api" target="_blank">📋 JSON API Docs</a></p>
                    <p><a href="${req.protocol}://${req.get('host')}/api/marathons" target="_blank">🏃‍♂️ Get All Marathons</a></p>
                    <p><a href="${req.protocol}://${req.get('host')}/" target="_blank">🏠 Server Status</a></p>
                </div>
                <div>
                    <h3>Frontend Testing:</h3>
                    <p><a href="http://localhost:5173/api-tester" target="_blank">🔧 API Tester Page</a></p>
                    <p><a href="http://localhost:5173/" target="_blank">🖥️ Frontend App</a></p>
                </div>
            </div>
        </div>

        <div class="section">
            <h2>📊 Response Format</h2>
            <div class="sample-data">
                <pre>// Success Response\n{\n  "success": true,\n  "message": "Operation successful",\n  "data": { ... },\n  "pagination": { ... } // For paginated results\n}\n\n// Error Response\n{\n  "success": false,\n  "message": "Error description",\n  "errors": [ ... ] // Validation errors if any\n}</pre>
            </div>
        </div>
    </div>
</body>
</html>
  `;
  res.send(html);
});

// API Documentation Route
app.get('/api', (req, res) => {
  res.json({
    message: 'Marathon Management System API Documentation',
    version: '1.0.0',
    baseURL: `${req.protocol}://${req.get('host')}/api`,
    routes: {
      authentication: {
        test: {
          method: 'POST',
          path: '/api/auth/test',
          description: 'Test endpoint for debugging',
          auth: false
        },
        login: {
          method: 'POST',
          path: '/api/auth/login',
          description: 'Login with Firebase ID token',
          auth: false,
          body: { idToken: 'string', userData: { uid: 'string', email: 'string', displayName: 'string', photoURL: 'string' } }
        },
        register: {
          method: 'POST',
          path: '/api/auth/register',
          description: 'Register new user with Firebase ID token',
          auth: false,
          body: { idToken: 'string', userData: { uid: 'string', email: 'string', displayName: 'string', photoURL: 'string' } }
        },
        verify: {
          method: 'GET',
          path: '/api/auth/verify',
          description: 'Verify JWT token validity',
          auth: true
        },
        profile: {
          method: 'GET',
          path: '/api/auth/profile',
          description: 'Get user profile',
          auth: true
        }
      },
      marathons: {
        getAll: {
          method: 'GET',
          path: '/api/marathons',
          description: 'Get all marathons with pagination, search, and filters',
          auth: false,
          query: { page: 'number', limit: 'number', search: 'string', distance: '3k|10k|25k|full marathon', status: 'upcoming|open|closed' }
        },
        getById: {
          method: 'GET',
          path: '/api/marathons/:id',
          description: 'Get marathon by ID',
          auth: false
        },
        create: {
          method: 'POST',
          path: '/api/marathons',
          description: 'Create new marathon',
          auth: true,
          body: {
            title: 'string',
            image: 'URL',
            startRegistrationDate: 'ISO8601',
            endRegistrationDate: 'ISO8601',
            marathonStartDate: 'ISO8601',
            location: 'string',
            runningDistance: '3k|10k|25k|full marathon',
            description: 'string'
          }
        },
        update: {
          method: 'PUT',
          path: '/api/marathons/:id',
          description: 'Update marathon (creator only)',
          auth: true
        },
        delete: {
          method: 'DELETE',
          path: '/api/marathons/:id',
          description: 'Delete marathon (creator only)',
          auth: true
        }
      },
      registrations: {
        getMyRegistrations: {
          method: 'GET',
          path: '/api/registrations/my-registrations',
          description: 'Get current user registrations',
          auth: true,
          query: { page: 'number', limit: 'number', status: 'registered|cancelled' }
        },
        getByMarathon: {
          method: 'GET',
          path: '/api/registrations/marathon/:marathonId',
          description: 'Get registrations for a marathon (creator only)',
          auth: true,
          query: { page: 'number', limit: 'number' }
        },
        register: {
          method: 'POST',
          path: '/api/registrations',
          description: 'Register for a marathon',
          auth: true,
          body: {
            marathonId: 'mongoId',
            firstName: 'string',
            lastName: 'string',
            email: 'email',
            phone: 'phone',
            additionalInfo: 'string (optional)'
          }
        },
        getById: {
          method: 'GET',
          path: '/api/registrations/:id',
          description: 'Get registration by ID',
          auth: true
        },
        delete: {
          method: 'DELETE',
          path: '/api/registrations/:id',
          description: 'Cancel registration',
          auth: true
        }
      }
    },
    sampleData: {
      marathon: {
        title: 'Boston Marathon',
        description: 'Annual marathon in Boston',
        startDate: '2024-04-15T09:00:00Z',
        location: 'Boston, MA',
        runningDistance: '42.195',
        totalSlots: 30000,
        registrationDeadline: '2024-03-15T23:59:59Z'
      },
      registration: {
        firstName: 'John',
        lastName: 'Doe',
        email: 'john@example.com',
        phone: '123-456-7890',
        emergencyContact: 'Jane Doe - 987-654-3210',
        tShirtSize: 'M'
      }
    }
  });
});

app.use('/api/auth', authRoutes);
app.use('/api/marathons', marathonRoutes);
app.use('/api/registrations', registrationRoutes);

// 404 handler
app.use('*', (req, res) => {
  res.status(404).json({
    success: false,
    message: 'API route not found',
  });
});

// Error handling middleware
app.use(errorHandler);

app.listen(PORT, () => {
  console.log(`🚀 Server is running on port ${PORT}`);
  console.log(`📊 Environment: ${process.env.NODE_ENV}`);
  console.log(`🌐 Allowed Origins: ${allowedOrigins.join(', ')}`);
  console.log(`💾 Database: ${process.env.DB_NAME} on ${process.env.DB_CLUSTER}`);
});