const { body, param } = require('express-validator');
const { CLAIM_STATUSES } = require('../config/constants');

const createClaimRules = [
  body('item').optional().isMongoId().withMessage('Invalid item id'),
  body('itemId').optional().isMongoId().withMessage('Invalid item id'),
  body('explanation')
    .trim()
    .isLength({ min: 20, max: 1000 })
    .withMessage('Please explain your ownership in at least 20 characters'),
  body('identifyingDetails')
    .trim()
    .isLength({ min: 5, max: 500 })
    .withMessage('Identifying details must be 5-500 characters'),
  body('additionalInfo').optional({ values: 'falsy' }).isLength({ max: 500 }).withMessage('Additional information cannot exceed 500 characters'),
];

const updateStatusRules = [
  param('id').isMongoId().withMessage('Invalid claim id'),
  body('status')
    .isIn(CLAIM_STATUSES.filter((status) => status !== 'pending'))
    .withMessage('Status must be approved or rejected'),
  body('reviewNote').optional({ values: 'falsy' }).isLength({ max: 300 }).withMessage('Review note cannot exceed 300 characters'),
];

module.exports = { createClaimRules, updateStatusRules };
