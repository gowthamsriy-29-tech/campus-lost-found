const mongoose = require('mongoose');
const { CLAIM_STATUSES } = require('../config/constants');

const claimSchema = new mongoose.Schema(
  {
    item: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Item',
      required: [true, 'The item being claimed is required'],
      index: true,
    },
    claimant: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'The claimant is required'],
      index: true,
    },
    explanation: {
      type: String,
      required: [true, 'Please explain why the item belongs to you'],
      trim: true,
      minlength: [20, 'Explanation must be at least 20 characters'],
      maxlength: [1000, 'Explanation cannot exceed 1000 characters'],
    },
    identifyingDetails: {
      type: String,
      required: [true, 'Please add details only the owner would know'],
      trim: true,
      minlength: [5, 'Identifying details must be at least 5 characters'],
      maxlength: [500, 'Identifying details cannot exceed 500 characters'],
    },
    additionalInfo: {
      type: String,
      trim: true,
      maxlength: [500, 'Additional information cannot exceed 500 characters'],
      default: '',
    },
    status: {
      type: String,
      enum: { values: CLAIM_STATUSES, message: 'Claim status must be pending, approved or rejected' },
      default: 'pending',
      index: true,
    },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    reviewedAt: {
      type: Date,
      default: null,
    },
    reviewNote: {
      type: String,
      trim: true,
      maxlength: [300, 'Review note cannot exceed 300 characters'],
      default: '',
    },
  },
  { timestamps: true }
);

// One claim per student per item (a rejected claim cannot be spammed back in).
claimSchema.index({ item: 1, claimant: 1 }, { unique: true });

module.exports = mongoose.model('Claim', claimSchema);
