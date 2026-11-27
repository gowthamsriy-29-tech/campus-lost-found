const Item = require('../models/Item');
const Claim = require('../models/Claim');
const User = require('../models/User');
const asyncHandler = require('../utils/asyncHandler');

/**
 * GET /api/stats  (public)
 * Live statistics for the home page. Nothing here is hardcoded - every value is
 * a countDocuments() call against MongoDB.
 */
const getPublicStats = asyncHandler(async (_req, res) => {
  const [totalItems, recoveredItems, activeLost, activeFound, totalUsers, totalClaims] = await Promise.all([
    Item.countDocuments(),
    Item.countDocuments({ status: 'recovered' }),
    Item.countDocuments({ type: 'lost', status: 'active' }),
    Item.countDocuments({ type: 'found', status: 'active' }),
    User.countDocuments(),
    Claim.countDocuments(),
  ]);

  res.json({
    success: true,
    data: {
      totalItems,
      recoveredItems,
      activeLost,
      activeFound,
      totalUsers,
      totalClaims,
      recoveryRate: totalItems ? Math.round((recoveredItems / totalItems) * 100) : 0,
    },
  });
});

module.exports = { getPublicStats };
