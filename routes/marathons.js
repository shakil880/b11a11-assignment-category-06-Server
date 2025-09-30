import express from 'express';
import { body, validationResult, query } from 'express-validator';
import { verifyToken } from '../middleware/auth.js';
import Marathon from '../models/Marathon.js';
import User from '../models/User.js';

const router = express.Router();

// Validation middleware
const validateMarathon = [
  body('title')
    .trim()
    .isLength({ min: 1, max: 100 })
    .withMessage('Title must be between 1 and 100 characters'),
  body('image')
    .isURL()
    .withMessage('Image must be a valid URL'),
  body('startRegistrationDate')
    .isISO8601()
    .withMessage('Start registration date must be a valid date'),
  body('endRegistrationDate')
    .isISO8601()
    .withMessage('End registration date must be a valid date'),
  body('marathonStartDate')
    .isISO8601()
    .withMessage('Marathon start date must be a valid date'),
  body('location')
    .trim()
    .isLength({ min: 1 })
    .withMessage('Location is required'),
  body('runningDistance')
    .isIn(['3k', '10k', '25k', 'full marathon'])
    .withMessage('Running distance must be one of: 3k, 10k, 25k, full marathon'),
  body('description')
    .trim()
    .isLength({ min: 1, max: 1000 })
    .withMessage('Description must be between 1 and 1000 characters'),
];

// @desc    Get all marathons with search and filter
// @route   GET /api/marathons
// @access  Public
router.get('/', [
  query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive integer'),
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limit must be between 1 and 100'),
  query('search').optional().isString().withMessage('Search must be a string'),
  query('distance').optional().isIn(['3k', '10k', '25k', 'full marathon']).withMessage('Invalid distance filter'),
  query('status').optional().isIn(['upcoming', 'open', 'closed']).withMessage('Invalid status filter'),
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

    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;
    const { search, distance, status } = req.query;

    // Build query
    let query = { isActive: true };

    if (search) {
      query.$text = { $search: search };
    }

    if (distance) {
      query.runningDistance = distance;
    }

    // Get marathons
    let marathons = await Marathon.find(query)
      .populate('createdBy', 'firstName lastName fullName')
      .sort({ marathonStartDate: 1 })
      .skip(skip)
      .limit(limit);

    // Filter by status if provided
    if (status) {
      marathons = marathons.filter(marathon => marathon.registrationStatus === status);
    }

    const total = await Marathon.countDocuments(query);

    res.json({
      success: true,
      data: marathons,
      pagination: {
        currentPage: page,
        totalPages: Math.ceil(total / limit),
        totalCount: total,
        hasNext: page < Math.ceil(total / limit),
        hasPrev: page > 1,
      },
    });
  } catch (error) {
    console.error('Get marathons error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch marathons',
    });
  }
});

// @desc    Get user's created marathons
// @route   GET /api/marathons/my-marathons
// @access  Private
router.get('/my-marathons', verifyToken, async (req, res) => {
  try {
    console.log('=== MY MARATHONS REQUEST ===');
    console.log('User:', req.user);
    console.log('User ID:', req.user?._id);
    
    const user = req.user;
    
    const marathons = await Marathon.find({ 
      createdBy: user._id,
      isActive: true 
    })
    .populate('createdBy', 'firstName lastName fullName')
    .sort({ createdAt: -1 });

    console.log('Found marathons:', marathons.length);
    console.log('Marathons:', marathons.map(m => ({ id: m._id, title: m.title, createdBy: m.createdBy })));

    res.json({
      success: true,
      data: marathons,
      count: marathons.length
    });
  } catch (error) {
    console.error('Get my marathons error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch your marathons',
    });
  }
});

// @desc    Get single marathon
// @route   GET /api/marathons/:id
// @access  Public
router.get('/:id', async (req, res) => {
  try {
    const marathon = await Marathon.findById(req.params.id)
      .populate('createdBy', 'firstName lastName fullName');

    if (!marathon || !marathon.isActive) {
      return res.status(404).json({
        success: false,
        message: 'Marathon not found',
      });
    }

    res.json({
      success: true,
      data: marathon,
    });
  } catch (error) {
    console.error('Get marathon error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch marathon',
    });
  }
});

// @desc    Create new marathon
// @route   POST /api/marathons
// @access  Private
router.post('/', verifyToken, validateMarathon, async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation errors',
        errors: errors.array(),
      });
    }

    // User is already available from middleware
    const user = req.user;

    const marathon = new Marathon({
      ...req.body,
      createdBy: user._id,
    });

    await marathon.save();
    await marathon.populate('createdBy', 'firstName lastName fullName');

    res.status(201).json({
      success: true,
      message: 'Marathon created successfully',
      data: marathon,
    });
  } catch (error) {
    console.error('Create marathon error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to create marathon',
    });
  }
});

// @desc    Update marathon
// @route   PUT /api/marathons/:id
// @access  Private
router.put('/:id', verifyToken, validateMarathon, async (req, res) => {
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

    const marathon = await Marathon.findById(req.params.id);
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
        message: 'Not authorized to update this marathon',
      });
    }

    const updatedMarathon = await Marathon.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true, runValidators: true }
    ).populate('createdBy', 'firstName lastName fullName');

    res.json({
      success: true,
      message: 'Marathon updated successfully',
      data: updatedMarathon,
    });
  } catch (error) {
    console.error('Update marathon error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update marathon',
    });
  }
});

// @desc    Delete marathon
// @route   DELETE /api/marathons/:id
// @access  Private
router.delete('/:id', verifyToken, async (req, res) => {
  try {
    const user = req.user;

    const marathon = await Marathon.findById(req.params.id);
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
        message: 'Not authorized to delete this marathon',
      });
    }

    // Soft delete
    marathon.isActive = false;
    await marathon.save();

    res.json({
      success: true,
      message: 'Marathon deleted successfully',
    });
  } catch (error) {
    console.error('Delete marathon error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete marathon',
    });
  }
});

export default router;