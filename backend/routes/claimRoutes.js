const express = require('express');
const {
  createClaim,
  getMyClaims,
  getClaimsForItem,
  getClaimById,
  updateClaimStatus,
} = require('../controllers/claimController');
const { protect } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { createClaimRules, updateStatusRules } = require('../validators/claimValidators');

const router = express.Router();

router.use(protect); // every claim route needs a logged in user

router.post('/', createClaimRules, validate, createClaim);
router.get('/my-claims', getMyClaims);
router.get('/item/:itemId', getClaimsForItem);
router.get('/:id', getClaimById);
router.patch('/:id/status', updateStatusRules, validate, updateClaimStatus);

module.exports = router;
