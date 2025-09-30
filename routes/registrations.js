import express from 'express';
import { body, validationResult, query } from 'express-validator';
import { verifyToken } from '../middleware/auth.js';
import Registration from '../models/Registration.js';
import Marathon from '../models/Marathon.js';
import User from '../models/User.js';

const router = express.Router();

const validateRegistration = [
  body('marathonId')
    .isMongoId()
    .withMessage('Valid marathon ID is required'),
  body('firstName')
    .trim()
    .isLength({ min: 1 })
    .withMessage('First name is required'),
  body('lastName')
    .trim()
    .isLength({ min: 1 })
    .withMessage('Last name is required'),
  body('email')
    .isEmail()
    .withMessage('Valid email is required'),
  body('phone')
    .isMobilePhone()
    .withMessage('Valid phone number is required'),
  body('additionalInfo')
    .optional()
    .isLength({ max: 500 })
    .withMessage('Additional info cannot exceed 500 characters'),
];


router.get('/my-registrations', verifyToken, async (req, res) => {
  try {
    console.log('=== MY REGISTRATIONS REQUEST ===');
    console.log('User:', req.user.email);
    console.log('Query params:', req.query);
    
    // Simple validation without express-validator to avoid 400 errors
    const user = req.user;
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit) || 10));
    const skip = (page - 1) * limit;
    const status = req.query.status;

    // Build query
    let query = { user: user._id };
    if (status) {
      query.status = status;
    }

    const registrations = await Registration.find(query)
      .populate({
        path: 'marathon',
        populate: {
          path: 'createdBy',
          select: 'firstName lastName fullName',
        },
      })
      .sort({ registrationDate: -1 })
      .skip(skip)
      .limit(limit);

    const total = await Registration.countDocuments(query);

    res.json({
      success: true,
      data: registrations,
      pagination: {
        currentPage: page,
        totalPages: Math.ceil(total / limit),
        totalCount: total,
        hasNext: page < Math.ceil(total / limit),
        hasPrev: page > 1,
      },
    });
  } catch (error) {
    console.error('Get my registrations error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch registrations',
    });
  }
});


router.get('/marathon/:marathonId', verifyToken, [
  query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive integer'),
  query('limit').optional().isInt({ min: 1, max: 50 }).withMessage('Limit must be between 1 and 50'),
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation errors',
        errors: errors.array(),
      });
    }

    const user = req.user;

    const marathon = await Marathon.findById(req.params.marathonId);
    if (!marathon || !marathon.isActive) {
      return res.status(404).json({
        success: false,
        message: 'Marathon not found',
      });
    }

    // Check if user is the creator or admin
    if (marathon.createdBy.toString() !== user._id.toString() && user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to view these registrations',
      });
    }

    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;

    const registrations = await Registration.find({ 
      marathon: req.params.marathonId,
      status: 'registered' 
    })
      .populate('user', 'firstName lastName fullName email')
      .sort({ registrationDate: -1 })
      .skip(skip)
      .limit(limit);

    const total = await Registration.countDocuments({ 
      marathon: req.params.marathonId,
      status: 'registered' 
    });

    res.json({
      success: true,
      data: registrations,
      pagination: {
        currentPage: page,
        totalPages: Math.ceil(total / limit),
        totalCount: total,
        hasNext: page < Math.ceil(total / limit),
        hasPrev: page > 1,
      },
    });
  } catch (error) {
    console.error('Get marathon registrations error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch marathon registrations',
    });
  }
});


router.post('/', verifyToken, validateRegistration, async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation errors',
        errors: errors.array(),
      });
    }

    const user = req.user;

    const { marathonId, firstName, lastName, email, phone, additionalInfo } = req.body;


    const marathon = await Marathon.findById(marathonId);
    if (!marathon || !marathon.isActive) {
      return res.status(404).json({
        success: false,
        message: 'Marathon not found',
      });
    }


    const now = new Date();
    if (now < marathon.startRegistrationDate) {
      return res.status(400).json({
        success: false,
        message: 'Registration has not started yet',
      });
    }

    if (now > marathon.endRegistrationDate) {
      return res.status(400).json({
        success: false,
        message: 'Registration has ended',
      });
    }

    const existingRegistration = await Registration.findOne({
      user: user._id,
      marathon: marathonId,
      status: 'registered',
    });

    if (existingRegistration) {
      return res.status(400).json({
        success: false,
        message: 'You are already registered for this marathon',
      });
    }


    const registration = new Registration({
      user: user._id,
      marathon: marathonId,
      firstName,
      lastName,
      email,
      phone,
      additionalInfo,
    });

    await registration.save();


    await Marathon.findByIdAndUpdate(marathonId, {
      $inc: { totalRegistrationCount: 1 },
    });

    // Populate the registration
    await registration.populate('marathon', 'title marathonStartDate location runningDistance');
    await registration.populate('user', 'firstName lastName fullName email');

    res.status(201).json({
      success: true,
      message: 'Registration successful',
      data: registration,
    });
  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({
      success: false,
      message: 'Registration failed',
    });
  }
});


router.delete('/:id', verifyToken, async (req, res) => {
  try {
    const user = await User.findOne({ uid: req.user.uid });
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
      });
    }

    const registration = await Registration.findById(req.params.id)
      .populate('marathon');

    if (!registration) {
      return res.status(404).json({
        success: false,
        message: 'Registration not found',
      });
    }


    if (registration.user.toString() !== user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to cancel this registration',
      });
    }


    if (registration.status === 'cancelled') {
      return res.status(400).json({
        success: false,
        message: 'Registration is already cancelled',
      });
    }


    const now = new Date();
    if (now >= registration.marathon.marathonStartDate) {
      return res.status(400).json({
        success: false,
        message: 'Cannot cancel registration after marathon has started',
      });
    }


    registration.status = 'cancelled';
    await registration.save();


    await Marathon.findByIdAndUpdate(registration.marathon._id, {
      $inc: { totalRegistrationCount: -1 },
    });

    res.json({
      success: true,
      message: 'Registration cancelled successfully',
    });
  } catch (error) {
    console.error('Cancel registration error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to cancel registration',
    });
  }
});


router.get('/:id', verifyToken, async (req, res) => {
  try {
    const user = await User.findOne({ uid: req.user.uid });
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
      });
    }

    const registration = await Registration.findById(req.params.id)
      .populate('marathon')
      .populate('user', 'firstName lastName fullName email');

    if (!registration) {
      return res.status(404).json({
        success: false,
        message: 'Registration not found',
      });
    }


    const isOwner = registration.user._id.toString() === user._id.toString();
    const isMarathonCreator = registration.marathon.createdBy.toString() === user._id.toString();
    const isAdmin = user.role === 'admin';

    if (!isOwner && !isMarathonCreator && !isAdmin) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to view this registration',
      });
    }

    res.json({
      success: true,
      data: registration,
    });
  } catch (error) {
    console.error('Get registration error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch registration',
    });
  }
});

export default router;