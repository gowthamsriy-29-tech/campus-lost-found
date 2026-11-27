const mongoose = require('mongoose');
const { CATEGORIES, ITEM_TYPES, ITEM_STATUSES } = require('../config/constants');

const itemSchema = new mongoose.Schema(
  {
    itemName: {
      type: String,
      required: [true, 'Item name is required'],
      trim: true,
      minlength: [3, 'Item name must be at least 3 characters'],
      maxlength: [80, 'Item name cannot exceed 80 characters'],
    },
    category: {
      type: String,
      required: [true, 'Category is required'],
      enum: { values: CATEGORIES, message: 'Please choose a valid category' },
      index: true,
    },
    description: {
      type: String,
      required: [true, 'Description is required'],
      trim: true,
      minlength: [10, 'Description must be at least 10 characters'],
      maxlength: [1000, 'Description cannot exceed 1000 characters'],
    },
    location: {
      type: String,
      required: [true, 'Location is required'],
      trim: true,
      maxlength: [120, 'Location cannot exceed 120 characters'],
      index: true,
    },
    date: {
      type: Date,
      required: [true, 'Date is required'],
      validate: {
        validator(value) {
          // A report cannot be dated in the future.
          return value <= new Date(Date.now() + 60 * 60 * 1000);
        },
        message: 'The date cannot be in the future',
      },
    },
    type: {
      type: String,
      required: [true, 'Listing type is required'],
      enum: { values: ITEM_TYPES, message: 'Type must be lost or found' },
      lowercase: true,
      index: true,
    },
    image: {
      type: String,
      default: null, // relative path such as /uploads/item-1712-123.png
    },
    additionalDetails: {
      type: String,
      trim: true,
      maxlength: [500, 'Additional details cannot exceed 500 characters'],
      default: '',
    },
    reportedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    status: {
      type: String,
      enum: { values: ITEM_STATUSES, message: 'Status must be active, claimed or recovered' },
      default: 'active',
      index: true,
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Compound index for the most common browse query: active lost/found items, newest first.
itemSchema.index({ status: 1, type: 1, createdAt: -1 });
itemSchema.index({ itemName: 1 });

// Friendly label used by the UI ("Lost" / "Found").
itemSchema.virtual('typeLabel').get(function typeLabel() {
  return this.type === 'lost' ? 'Lost' : 'Found';
});

module.exports = mongoose.model('Item', itemSchema);
module.exports.CATEGORIES = CATEGORIES;
