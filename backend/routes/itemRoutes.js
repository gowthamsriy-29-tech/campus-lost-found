const express = require('express');
const {
  getItems,
  getItem,
  createItem,
  updateItem,
  deleteItem,
  getItemMatches,
  getFilterOptions,
} = require('../controllers/itemController');
const { protect, optionalAuth } = require('../middleware/auth');
const { uploadItemImage } = require('../middleware/upload');
const validate = require('../middleware/validate');
const { itemRules, listQueryRules, idRule } = require('../validators/itemValidators');

const router = express.Router();

// Public (with an optional token so "mine=true" and myClaim work)
router.get('/', optionalAuth, listQueryRules, validate, getItems);
router.get('/filters', getFilterOptions);
router.get('/:id/matches', optionalAuth, idRule, validate, getItemMatches);
router.get('/:id', optionalAuth, idRule, validate, getItem);

// Protected
router.post('/', protect, uploadItemImage, itemRules(false), validate, createItem);
router.put('/:id', protect, uploadItemImage, idRule, itemRules(true), validate, updateItem);
router.delete('/:id', protect, idRule, validate, deleteItem);

module.exports = router;
