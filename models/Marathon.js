import mongoose from 'mongoose';

const marathonSchema = new mongoose.Schema({
  title: {
    type: String,
    required: [true, 'Marathon title is required'],
    trim: true,
    maxLength: [100, 'Title cannot exceed 100 characters'],
  },
  image: {
    type: String,
    required: [true, 'Marathon image is required'],
  },
  startRegistrationDate: {
    type: Date,
    required: [true, 'Start registration date is required'],
  },
  endRegistrationDate: {
    type: Date,
    required: [true, 'End registration date is required'],
    validate: {
      validator: function(value) {
        return value > this.startRegistrationDate;
      },
      message: 'End registration date must be after start registration date',
    },
  },
  marathonStartDate: {
    type: Date,
    required: [true, 'Marathon start date is required'],
    validate: {
      validator: function(value) {
        return value > this.endRegistrationDate;
      },
      message: 'Marathon start date must be after end registration date',
    },
  },
  location: {
    type: String,
    required: [true, 'Marathon location is required'],
    trim: true,
  },
  runningDistance: {
    type: String,
    required: [true, 'Running distance is required'],
    enum: ['3k', '10k', '25k', 'full marathon'],
  },
  description: {
    type: String,
    required: [true, 'Marathon description is required'],
    maxLength: [1000, 'Description cannot exceed 1000 characters'],
  },
  totalRegistrationCount: {
    type: Number,
    default: 0,
    min: 0,
  },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  isActive: {
    type: Boolean,
    default: true,
  },
}, {
  timestamps: true,
});

// Index for better query performance
marathonSchema.index({ title: 'text', location: 'text', description: 'text' });
marathonSchema.index({ marathonStartDate: 1 });
marathonSchema.index({ runningDistance: 1 });
marathonSchema.index({ isActive: 1 });

// Virtual for registration status
marathonSchema.virtual('registrationStatus').get(function() {
  const now = new Date();
  if (now < this.startRegistrationDate) {
    return 'upcoming';
  } else if (now >= this.startRegistrationDate && now <= this.endRegistrationDate) {
    return 'open';
  } else {
    return 'closed';
  }
});

// Virtual for marathon status
marathonSchema.virtual('marathonStatus').get(function() {
  const now = new Date();
  if (now < this.marathonStartDate) {
    return 'upcoming';
  } else {
    return 'completed';
  }
});

// Ensure virtual fields are serialized
marathonSchema.set('toJSON', {
  virtuals: true,
});

const Marathon = mongoose.model('Marathon', marathonSchema);

export default Marathon;