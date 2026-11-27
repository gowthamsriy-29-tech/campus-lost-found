const Item = require('../models/Item');
const Claim = require('../models/Claim');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { findMatches } = require('../utils/matching');
const { removeUploadedFile, imageUrl } = require('../utils/fileUtils');
const { CATEGORIES, ITEM_TYPES, ITEM_STATUSES } = require('../config/constants');

const escapeRegex = (value) => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Compare an item's reporter with the logged in user. */
const isOwner = (item, user) => {
  if (!item || !user) return false;
  const reporterId = item.reportedBy && item.reportedBy._id ? item.reportedBy._id : item.reportedBy;
  return String(reporterId) === String(user._id);
};

/** Reporter details shown in public responses (never the email address). */
const PUBLIC_REPORTER_FIELDS = 'name studentId role';

/**
 * Build a Mongo filter object from the query string.
 * Every filter is applied inside the database (no filtering in JavaScript).
 */
const buildFilter = (query, { defaultStatus = 'active' } = {}) => {
  const filter = {};

  const status = query.status || defaultStatus;
  if (status && status !== 'all') {
    if (!ITEM_STATUSES.includes(status)) throw new ApiError(400, 'Status must be active, claimed, recovered or all.');
    filter.status = status;
  }

  if (query.type && query.type !== 'all') {
    if (!ITEM_TYPES.includes(query.type)) throw new ApiError(400, 'Type must be lost, found or all.');
    filter.type = query.type;
  }

  if (query.category && query.category !== 'all') {
    filter.category = query.category;
  }

  if (query.location && query.location !== 'all') {
    // exact location match, case-insensitive
    filter.location = new RegExp(`^${escapeRegex(query.location.trim())}$`, 'i');
  }

  if (query.search && String(query.search).trim()) {
    const term = new RegExp(escapeRegex(String(query.search).trim()), 'i');
    filter.$or = [{ itemName: term }, { description: term }, { additionalDetails: term }, { location: term }, { category: term }];
  }

  if (query.dateFrom || query.dateTo) {
    filter.date = {};
    if (query.dateFrom) filter.date.$gte = new Date(query.dateFrom);
    if (query.dateTo) filter.date.$lte = new Date(query.dateTo);
  }

  return filter;
};

/** Map the sort parameter to a Mongoose sort object. */
const buildSort = (sort) => {
  switch (sort) {
    case 'oldest':
      return { createdAt: 1 };
    case 'name':
      return { itemName: 1 };
    case 'date':
      return { date: -1 };
    case 'newest':
    default:
      return { createdAt: -1 };
  }
};

/**
 * GET /api/items
 * Public browse endpoint: search + filter + sort + pagination, all in MongoDB.
 */
const getItems = asyncHandler(async (req, res) => {
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(60, Math.max(1, parseInt(req.query.limit, 10) || 12));

  const onlyMine = req.query.mine === 'true' || req.query.mine === true;
  if (onlyMine && !req.user) throw new ApiError(401, 'Please log in to see your own reports.');

  const filter = buildFilter(req.query, { defaultStatus: onlyMine ? 'all' : 'active' });
  if (onlyMine) filter.reportedBy = req.user._id;

  const [items, total] = await Promise.all([
    Item.find(filter)
      .populate('reportedBy', PUBLIC_REPORTER_FIELDS)
      .sort(buildSort(req.query.sort))
      .skip((page - 1) * limit)
      .limit(limit),
    Item.countDocuments(filter),
  ]);

  res.json({
    success: true,
    count: items.length,
    total,
    page,
    pages: Math.max(1, Math.ceil(total / limit)),
    data: items,
  });
});

/**
 * GET /api/items/filters
 * Distinct values straight from the database so the dropdowns never go stale.
 */
const getFilterOptions = asyncHandler(async (_req, res) => {
  const [locations, categories] = await Promise.all([
    Item.distinct('location'),
    Item.distinct('category'),
  ]);

  res.json({
    success: true,
    data: {
      categories: categories.sort((a, b) => a.localeCompare(b)),
      locations: locations.sort((a, b) => a.localeCompare(b)),
      allCategories: CATEGORIES,
      types: ITEM_TYPES,
      statuses: ITEM_STATUSES,
    },
  });
});

/**
 * GET /api/items/:id
 * Public details. Sensitive contact information is only added for the reporter
 * and for administrators.
 */
const getItem = asyncHandler(async (req, res) => {
  const item = await Item.findById(req.params.id).populate('reportedBy', PUBLIC_REPORTER_FIELDS);
  if (!item) throw new ApiError(404, 'Item not found.');

  const payload = item.toJSON();
  const owner = isOwner(item, req.user);
  const admin = req.user && req.user.role === 'admin';

  if (owner || admin) {
    // Owners and admins also see how many claims exist.
    payload.claimsCount = await Claim.countDocuments({ item: item._id });
  }

  if (req.user) {
    const myClaim = await Claim.findOne({ item: item._id, claimant: req.user._id }).select('status createdAt');
    payload.myClaim = myClaim || null;
    payload.canClaim =
      item.type === 'found' && item.status === 'active' && !owner && !myClaim && !admin;
  } else {
    payload.myClaim = null;
    payload.canClaim = false;
  }

  payload.isOwner = owner;

  res.json({ success: true, data: payload });
});

/**
 * POST /api/items  (protected)
 * Create a lost or found report. When a LOST item is reported, the rule based
 * matcher immediately looks for similar active FOUND items and returns them.
 */
const createItem = asyncHandler(async (req, res) => {
  const { itemName, category, description, location, date, type, additionalDetails } = req.body;

  const item = await Item.create({
    itemName,
    category,
    description,
    location,
    date,
    type,
    additionalDetails,
    image: imageUrl(req.file),
    reportedBy: req.user._id,
    status: 'active',
  });

  // Smart duplicate / matching alerts (works in both directions).
  const oppositeType = item.type === 'lost' ? 'found' : 'lost';
  const candidates = await Item.find({ type: oppositeType, status: 'active' })
    .populate('reportedBy', 'name')
    .limit(200);

  const matches = findMatches(item, candidates).map((match) => ({
    item: match.item.toJSON(),
    matchScore: match.matchScore,
    reasons: match.reasons,
  }));

  res.status(201).json({
    success: true,
    message:
      item.type === 'lost'
        ? 'Lost item reported successfully.'
        : 'Found item reported successfully. Thank you for helping a fellow student!',
    data: item,
    matches,
  });
});

/**
 * PUT /api/items/:id  (protected - reporter or admin)
 * Also accepts multipart/form-data so the image can be replaced.
 */
const updateItem = asyncHandler(async (req, res) => {
  const item = await Item.findById(req.params.id);
  if (!item) {
    if (req.file) removeUploadedFile(imageUrl(req.file));
    throw new ApiError(404, 'Item not found.');
  }

  const admin = req.user.role === 'admin';
  if (!isOwner(item, req.user) && !admin) {
    if (req.file) removeUploadedFile(imageUrl(req.file));
    throw new ApiError(403, 'You can only edit the reports you created.');
  }

  const editable = ['itemName', 'category', 'description', 'location', 'date', 'additionalDetails', 'type', 'status'];
  editable.forEach((field) => {
    if (req.body[field] !== undefined && req.body[field] !== '') item[field] = req.body[field];
  });

  if (req.body.status && !ITEM_STATUSES.includes(req.body.status)) {
    throw new ApiError(400, 'Status must be active, claimed or recovered.');
  }

  if (req.file) {
    const previous = item.image;
    item.image = imageUrl(req.file);
    removeUploadedFile(previous);
  }

  if (req.body.removeImage === 'true' || req.body.removeImage === true) {
    removeUploadedFile(item.image);
    item.image = null;
  }

  await item.save();

  res.json({ success: true, message: 'Report updated successfully.', data: item });
});

/**
 * DELETE /api/items/:id  (protected - reporter or admin)
 * Removes the report, its claims and the uploaded image.
 */
const deleteItem = asyncHandler(async (req, res) => {
  const item = await Item.findById(req.params.id);
  if (!item) throw new ApiError(404, 'Item not found.');

  if (!isOwner(item, req.user) && req.user.role !== 'admin') {
    throw new ApiError(403, 'You can only delete the reports you created.');
  }

  await Promise.all([Claim.deleteMany({ item: item._id }), item.deleteOne()]);
  removeUploadedFile(item.image);

  res.json({ success: true, message: 'Report deleted successfully.' });
});

/**
 * GET /api/items/:id/matches
 * "Possible matches" for the item details page.
 */
const getItemMatches = asyncHandler(async (req, res) => {
  const item = await Item.findById(req.params.id);
  if (!item) throw new ApiError(404, 'Item not found.');

  const oppositeType = item.type === 'lost' ? 'found' : 'lost';
  const candidates = await Item.find({ type: oppositeType, status: 'active' })
    .populate('reportedBy', 'name')
    .limit(200);

  const matches = findMatches(item, candidates).map((match) => ({
    item: match.item.toJSON(),
    matchScore: match.matchScore,
    reasons: match.reasons,
  }));

  res.json({ success: true, count: matches.length, data: matches });
});

module.exports = {
  getItems,
  getItem,
  createItem,
  updateItem,
  deleteItem,
  getItemMatches,
  getFilterOptions,
  buildFilter,
  buildSort,
  isOwner,
};
