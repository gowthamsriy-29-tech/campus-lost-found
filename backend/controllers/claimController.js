const Claim = require('../models/Claim');
const Item = require('../models/Item');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { CLAIM_STATUSES } = require('../config/constants');

const ITEM_FIELDS = 'itemName category description location date type image status';

/**
 * POST /api/claims  (protected)
 * A student claims a FOUND item. Rules enforced here:
 *  - the item must exist and be a found item that is still active
 *  - you cannot claim an item you reported yourself
 *  - one claim per student per item
 */
const createClaim = asyncHandler(async (req, res) => {
  const { explanation, identifyingDetails, additionalInfo } = req.body;
  const itemId = req.body.item || req.body.itemId;

  if (!itemId) throw new ApiError(400, 'The item being claimed is required.');

  const item = await Item.findById(itemId);
  if (!item) throw new ApiError(404, 'Item not found.');

  if (item.type !== 'found') {
    throw new ApiError(400, 'Claims can only be submitted for found items.');
  }

  if (item.status !== 'active') {
    throw new ApiError(400, `This item is no longer open for claims (status: ${item.status}).`);
  }

  if (String(item.reportedBy) === String(req.user._id)) {
    throw new ApiError(403, 'You cannot submit a claim for an item you reported.');
  }

  const existing = await Claim.findOne({ item: item._id, claimant: req.user._id });
  if (existing) {
    throw new ApiError(409, `You have already submitted a claim for this item (status: ${existing.status}).`);
  }

  const claim = await Claim.create({
    item: item._id,
    claimant: req.user._id,
    explanation,
    identifyingDetails,
    additionalInfo,
    status: 'pending',
  });

  await claim.populate([
    { path: 'item', select: ITEM_FIELDS },
    { path: 'claimant', select: 'name email studentId' },
  ]);

  res.status(201).json({
    success: true,
    message: 'Claim submitted. The person who found the item will review it shortly.',
    data: claim,
  });
});

/**
 * GET /api/claims/my-claims  (protected)
 */
const getMyClaims = asyncHandler(async (req, res) => {
  const claims = await Claim.find({ claimant: req.user._id })
    .populate('item', ITEM_FIELDS)
    .populate('reviewedBy', 'name role')
    .sort({ createdAt: -1 });

  res.json({ success: true, count: claims.length, data: claims });
});

/**
 * GET /api/claims/item/:itemId  (protected - reporter of the item or admin)
 * Claims waiting for a decision on one of my found items.
 */
const getClaimsForItem = asyncHandler(async (req, res) => {
  const item = await Item.findById(req.params.itemId);
  if (!item) throw new ApiError(404, 'Item not found.');

  const isReporter = String(item.reportedBy) === String(req.user._id);
  if (!isReporter && req.user.role !== 'admin') {
    throw new ApiError(403, 'Only the person who reported this item can review its claims.');
  }

  const claims = await Claim.find({ item: item._id })
    .populate('claimant', 'name email studentId')
    .populate('reviewedBy', 'name role')
    .sort({ createdAt: -1 });

  res.json({ success: true, count: claims.length, data: claims });
});

/**
 * GET /api/claims/:id  (protected - claimant, item reporter or admin)
 */
const getClaimById = asyncHandler(async (req, res) => {
  const claim = await Claim.findById(req.params.id)
    .populate('item', `${ITEM_FIELDS} reportedBy`)
    .populate('claimant', 'name email studentId')
    .populate('reviewedBy', 'name role');

  if (!claim) throw new ApiError(404, 'Claim not found.');

  const isClaimant = String(claim.claimant._id) === String(req.user._id);
  const isReporter = claim.item && String(claim.item.reportedBy) === String(req.user._id);
  if (!isClaimant && !isReporter && req.user.role !== 'admin') {
    throw new ApiError(403, 'You are not allowed to view this claim.');
  }

  res.json({ success: true, data: claim });
});

/**
 * PATCH /api/claims/:id/status  (protected - item reporter or admin)
 * body: { status: 'approved' | 'rejected', reviewNote?: string }
 *
 * Approving a claim marks the found item as RECOVERED and rejects the other
 * pending claims for the same item, so the workflow always ends consistently.
 */
const updateClaimStatus = asyncHandler(async (req, res) => {
  const { status, reviewNote } = req.body;

  if (!CLAIM_STATUSES.includes(status) || status === 'pending') {
    throw new ApiError(400, 'Status must be either approved or rejected.');
  }

  const claim = await Claim.findById(req.params.id).populate('item', `${ITEM_FIELDS} reportedBy`);
  if (!claim) throw new ApiError(404, 'Claim not found.');

  const isReporter = claim.item && String(claim.item.reportedBy) === String(req.user._id);
  if (!isReporter && req.user.role !== 'admin') {
    throw new ApiError(403, 'Only the person who reported the item or an administrator can review this claim.');
  }

  if (claim.status !== 'pending') {
    throw new ApiError(400, `This claim has already been ${claim.status}.`);
  }

  claim.status = status;
  claim.reviewedBy = req.user._id;
  claim.reviewedAt = new Date();
  claim.reviewNote = reviewNote || '';
  await claim.save();

  if (status === 'approved') {
    await Item.findByIdAndUpdate(claim.item._id, { status: 'recovered' });
    await Claim.updateMany(
      { item: claim.item._id, _id: { $ne: claim._id }, status: 'pending' },
      { status: 'rejected', reviewedBy: req.user._id, reviewedAt: new Date(), reviewNote: 'Another claim for this item was approved.' }
    );
  }

  await claim.populate([
    { path: 'item', select: ITEM_FIELDS },
    { path: 'claimant', select: 'name email studentId' },
    { path: 'reviewedBy', select: 'name role' },
  ]);

  res.json({
    success: true,
    message:
      status === 'approved'
        ? 'Claim approved. The item is now marked as recovered.'
        : 'Claim rejected. The item stays available for other claims.',
    data: claim,
  });
});

module.exports = { createClaim, getMyClaims, getClaimsForItem, getClaimById, updateClaimStatus };
