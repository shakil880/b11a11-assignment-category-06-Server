import express from 'express';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';

const router = express.Router();

// @desc    Test endpoint to check what data is being sent
// @route   POST /api/auth/test
// @access  Public
router.post('/test', (req, res) => {
  console.log('Test request received:', req.body);
  res.json({
    success: true,
    message: 'Test endpoint working',
    receivedData: req.body
  });
});

// @desc    Authenticate user with Firebase ID token
// @route   POST /api/auth/login
// @access  Public
router.post('/login', async (req, res) => {
  try {
    console.log('=== LOGIN REQUEST ===');
    console.log('Request Headers:', req.headers);
    console.log('Request Body:', JSON.stringify(req.body, null, 2));
    console.log('Request Body Type:', typeof req.body);
    console.log('====================');
    
    const { idToken } = req.body;

    if (!idToken) {
      return res.status(400).json({
        success: false,
        message: 'Firebase ID token is required'
      });
    }

    // For now, we'll create a simple JWT without verifying Firebase token
    // In production, you should verify the Firebase token
    // const decodedToken = await admin.auth().verifyIdToken(idToken);
    
    // Since we don't have Firebase Admin SDK, we'll extract user info from the frontend
    // The frontend should send user data along with the token
    const userData = req.body.userData || {};
    
    const uid = userData.uid || 'firebase_user';
    const email = userData.email || 'user@example.com';
    const displayName = userData.displayName || userData.name || 'User';
    const photoURL = userData.photoURL || '';

    // Extract first and last name
    let fName = userData.firstName || '';
    let lName = userData.lastName || '';
    
    // If no firstName/lastName provided, try to extract from displayName
    if ((!userData.firstName || !userData.lastName) && displayName) {
      const nameParts = displayName.trim().split(' ');
      fName = nameParts[0] || userData.firstName || 'User';
      lName = nameParts.slice(1).join(' ') || userData.lastName || '';
    }
    
    // Ensure firstName is never empty
    if (!fName) {
      fName = email.split('@')[0]; // Use email prefix as fallback
    }
    
    console.log('Extracted names:', { fName, lName, displayName });

    // Check if user exists in database
    let user = await User.findOne({ uid });

    if (!user) {
      // Create new user if doesn't exist
      user = new User({
        uid,
        email,
        firstName: fName,
        lastName: lName,
        photoURL: photoURL || null,
      });

      await user.save();
      console.log('New user created:', { uid, email, firstName: fName, lastName: lName });
    } else {
      // Update user info if exists
      user.firstName = fName || user.firstName;
      user.lastName = lName || user.lastName;
      user.photoURL = photoURL || user.photoURL;
      await user.save();
      console.log('User updated:', { uid, email, firstName: fName, lastName: lName });
    }

    // Generate JWT token
    const token = jwt.sign(
      { userId: user._id, uid: user.uid, email: user.email },
      process.env.JWT_SECRET,
      { expiresIn: '24h' }
    );

    console.log('✅ JWT token generated:', token.substring(0, 20) + '...');

    res.json({
      success: true,
      message: 'Login successful',
      token,
      user: {
        id: user._id,
        uid: user.uid,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        fullName: user.fullName,
        photoURL: user.photoURL,
        role: user.role,
      },
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(401).json({
      success: false,
      message: 'Authentication failed',
    });
  }
});

// @desc    Register new user with Firebase ID token
// @route   POST /api/auth/register
// @access  Public
router.post('/register', async (req, res) => {
  try {
    console.log('=== REGISTER REQUEST ===');
    console.log('Request Headers:', req.headers);
    console.log('Request Body:', JSON.stringify(req.body, null, 2));
    console.log('========================');
    
    const { idToken } = req.body;

    if (!idToken) {
      return res.status(400).json({
        success: false,
        message: 'Firebase ID token is required'
      });
    }

    // Extract user data from request
    const userData = req.body.userData || {};
    
    const uid = userData.uid || 'firebase_user';
    const email = userData.email || 'user@example.com';
    const displayName = userData.displayName || userData.name || 'User';
    const photoURL = userData.photoURL || '';

    // Extract first and last name
    let fName = userData.firstName || 'User';
    let lName = userData.lastName || '';
    
    // If no firstName/lastName provided, try to extract from displayName
    if (!userData.firstName && displayName) {
      const nameParts = displayName.split(' ');
      fName = nameParts[0] || 'User';
      lName = nameParts.slice(1).join(' ') || '';
    }

    // Check if user already exists
    let user = await User.findOne({ uid });
    if (user) {
      console.log('👤 User already exists, updating info:', user.email);
      // Update existing user info
      user.firstName = fName || user.firstName;
      user.lastName = lName || user.lastName;
      user.photoURL = photoURL || user.photoURL;
      await user.save();
    } else {
      console.log('🆕 Creating new user:', email);
      // Create new user
      user = new User({
        uid,
        email,
        firstName: fName,
        lastName: lName,
        photoURL: photoURL || null,
      });

      await user.save();
    }

    // Generate JWT token
    const token = jwt.sign(
      { userId: user._id, uid: user.uid, email: user.email },
      process.env.JWT_SECRET,
      { expiresIn: '24h' }
    );

    res.status(201).json({
      success: true,
      message: 'User registered successfully',
      token,
      user: {
        id: user._id,
        uid: user.uid,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        fullName: user.fullName,
        photoURL: user.photoURL,
        role: user.role,
      },
    });
  } catch (error) {
    console.error('Registration error:', error);
    res.status(400).json({
      success: false,
      message: 'Registration failed',
    });
  }
});

// @desc    Get current user profile
// @route   GET /api/auth/profile
// @access  Private
router.get('/profile', async (req, res) => {
  try {
    const token = req.headers.authorization?.split(' ')[1];
    
    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'Access token is required',
      });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.userId);

    if (!user || !user.isActive) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
      });
    }

    res.json({
      success: true,
      user: {
        id: user._id,
        uid: user.uid,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        fullName: user.fullName,
        photoURL: user.photoURL,
        role: user.role,
      },
    });
  } catch (error) {
    console.error('Profile fetch error:', error);
    res.status(401).json({
      success: false,
      message: 'Invalid token',
    });
  }
});

// @desc    Verify JWT token
// @route   GET /api/auth/verify
// @access  Private
router.get('/verify', async (req, res) => {
  try {
    const token = req.headers.authorization?.split(' ')[1];
    
    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'Access token is required',
      });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.userId);

    if (!user || !user.isActive) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
      });
    }

    res.json({
      success: true,
      message: 'Token is valid',
      user: {
        id: user._id,
        uid: user.uid,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        fullName: user.fullName,
        photoURL: user.photoURL,
        role: user.role,
      },
    });
  } catch (error) {
    console.error('Token verification error:', error);
    res.status(401).json({
      success: false,
      message: 'Invalid or expired token',
    });
  }
});

export default router;