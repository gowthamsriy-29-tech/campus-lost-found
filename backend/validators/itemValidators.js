const { body, param, query } = require('express-validator');
const { CATEGORIES, ITEM_TYPES, ITEM_STATUSES } = require('../config/constants');

const itemRules = (isUpdate = false) => {
  const maybe = (chain) => (isUpdate ? chain.optional({ values: 'falsy' }) : chain);

  return [
    maybe(body('itemName').trim().notEmpty().withMessage('Item name is required'))
      .isLength({ min: 3, max: 80 })
      .withMessage('Item name must be 3-80 characters'),
    maybe(body('category').isIn(CATEGORIES).withMessage(`Category must be one of: ${CATEGORIES.join(', ')}`)),
    maybe(body('description').trim().notEmpty().withMessage('Description is required'))
      .isLength({ min: 10, max: 1000 })
      .withMessage('Description must be 10-1000 characters'),
    maybe(body('location').trim().notEmpty().withMessage('Location is required'))
      .isLength({ max: 120 })
      .withMessage('Location cannot exceed 120 characters'),
    maybe(body('date').isISO8601().withMessage('Please provide a valid date (YYYY-MM-DD)')),
    maybe(body('type').toLowerCase().isIn(ITEM_TYPES).withMessage('Type must be lost or found')),
    body('additionalDetails').optional({ values: 'falsy' }).isLength({ max: 500 }).withMessage('Additional details cannot exceed 500 characters'),
    body('status').optional({ values: 'falsy' }).isIn(ITEM_STATUSES).withMessage('Status must be active, claimed or recovered'),
  ];
};

const listQueryRules = [
  query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive number'),
  query('limit').optional().isInt({ min: 1, max: 60 }).withMessage('Limit must be between 1 and 60'),
  query('type').optional().isIn([...ITEM_TYPES, 'all']).withMessage('Type must be lost, found or all'),
  query('status').optional().isIn([...ITEM_STATUSES, 'all']).withMessage('Status must be active, claimed, recovered or all'),
];

const idRule = [param('id').isMongoId().withMessage('Invalid item id')];

module.exports = { itemRules, listQueryRules, idRule };
