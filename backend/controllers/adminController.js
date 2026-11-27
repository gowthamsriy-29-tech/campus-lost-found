const User = require('../models/User');
const Item = require('../models/Item');
const Claim = require('../models/Claim');
const asyncHandler = require('../utils/asyncHandler');
const { buildFilter, buildSort } = require('./itemController');

/**
 * GET /api/admin/dashboard  (admin only)
 * Every number comes from an aggregate/count query - nothing is hardcoded.
 */
const getDashboard = asyncHandler(async (_req, res) => {
  const [
    totalUsers,
    totalItems,
    lostItems,
    foundItems,
    activeItems,
    recoveredItems,
    claimedItems,
    totalClaims,
    pendingClaims,
    approvedClaims,
    rejectedClaims,
    itemsByCategory,
    recentItems,
    recentClaims,
  ] = await Promise.all([
    User.countDocuments(),
    Item.countDocuments(),
    Item.countDocuments({ type: 'lost' }),
    Item.countDocuments({ type: 'found' }),
    Item.countDocuments({ status: 'active' }),
    Item.countDocuments({ status: 'recovered' }),
    Item.countDocuments({ status: 'claimed' }),
    Claim.countDocuments(),
    Claim.countDocuments({ status: 'pending' }),
    Claim.countDocuments({ status: 'approved' }),
    Claim.countDocuments({ status: 'rejected' }),
    Item.aggregate([{ $group: { _id: '$category', count: { $sum: 1 } } }, { $sort: { count: -1 } }]),
    Item.find().populate('reportedBy', 'name').sort({ createdAt: -1 }).limit(5),
    Claim.find()
      .populate('item', 'itemName type')
      .populate('claimant', 'name')
      .sort({ createdAt: -1 })
      .limit(5),
  ]);

  res.json({
    success: true,
    data: {
      stats: {
        totalUsers,
        totalItems,
        lostItems,
        foundItems,
        activeItems,
        recoveredItems,
        claimedItems,
        totalClaims,
        pendingClaims,
        approvedClaims,
        rejectedClaims,
        recoveryRate: totalItems ? Math.round((recoveredItems / totalItems) * 100) : 0,
      },
      charts: {
        byCategory: itemsByCategory.map((row) => ({ category: row._id, count: row.count })),
        byStatus: [
          { label: 'Active', count: activeItems },
          { label: 'Claimed', count: claimedItems },
          { label: 'Recovered', count: recoveredItems },
        ],
        claims: [
          { label: 'Pending', count: pendingClaims },
          { label: 'Approved', count: approvedClaims },
          { label: 'Rejected', count: rejectedClaims },
        ],
      },
      recentItems,
      recentClaims,
    },
  });
});

/** GET /api/admin/users - registered students with their activity counts. */
const getUsers = asyncHandler(async (req, res) => {
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 20));
  const filter = {};

  if (req.query.search) {
    const term = new RegExp(String(req.query.search).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ name: term }, { email: term }, { studentId: term }];
  }

  const [users, total] = await Promise.all([
    User.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
    User.countDocuments(filter),
  ]);

  // Count reports per user with a single aggregation.
  const counts = await Item.aggregate([{ $group: { _id: '$reportedBy', count: { $sum: 1 } } }]);
  const countMap = new Map(counts.map((row) => [String(row._id), row.count]));

  res.json({
    success: true,
    count: users.length,
    total,
    page,
    pages: Math.max(1, Math.ceil(total / limit)),
    data: users.map((user) => ({ ...user.toSafeObject(), reportsCount: countMap.get(String(user._id)) || 0 })),
  });
});

/** GET /api/admin/items - every listing, any status. */
const getAllItems = asyncHandler(async (req, res) => {
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 20));

  const filter = buildFilter(req.query, { defaultStatus: 'all' });
  const [items, total] = await Promise.all([
    Item.find(filter)
      .populate('reportedBy', 'name email studentId')
      .sort(buildSort(req.query.sort))
      .skip((page - 1) * limit)
      .limit(limit),
    Item.countDocuments(filter),
  ]);

  res.json({ success: true, count: items.length, total, page, pages: Math.max(1, Math.ceil(total / limit)), data: items });
});

/** GET /api/admin/claims - every claim with item and claimant details. */
const getAllClaims = asyncHandler(async (req, res) => {
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 20));

  const filter = {};
  if (req.query.status && req.query.status !== 'all') filter.status = req.query.status;

  const [claims, total] = await Promise.all([
    Claim.find(filter)
      .populate('item', 'itemName category type status image')
      .populate('claimant', 'name email studentId')
      .populate('reviewedBy', 'name role')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    Claim.countDocuments(filter),
  ]);

  res.json({ success: true, count: claims.length, total, page, pages: Math.max(1, Math.ceil(total / limit)), data: claims });
});

module.exports = { getDashboard, getUsers, getAllItems, getAllClaims };
