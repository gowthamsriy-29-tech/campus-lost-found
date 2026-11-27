const express = require('express');
const { getDashboard, getUsers, getAllItems, getAllClaims } = require('../controllers/adminController');
const { protect, adminOnly } = require('../middleware/auth');
const { updateClaimStatus } = require('../controllers/claimController');
const validate = require('../middleware/validate');
const { updateStatusRules } = require('../validators/claimValidators');

const router = express.Router();

// Every admin route requires a valid token AND the admin role.
router.use(protect, adminOnly);

router.get('/dashboard', getDashboard);
router.get('/users', getUsers);
router.get('/items', getAllItems);
router.get('/claims', getAllClaims);

// Convenience alias so the admin UI can review a claim from its own screen.
router.patch('/claims/:id/status', updateStatusRules, validate, updateClaimStatus);

module.exports = router;
