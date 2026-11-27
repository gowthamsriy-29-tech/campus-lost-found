/**
 * Shared enumerations used by the models, the validators and the seed script.
 * Keeping them in one file means the frontend, the API and the database can never
 * drift apart.
 */

const CATEGORIES = [
  'Electronics',
  'Mobile Phones',
  'Wallets',
  'ID Cards',
  'Books and Notes',
  'Bags',
  'Clothing',
  'Accessories',
  'Keys',
  'Other',
];

const ITEM_TYPES = ['lost', 'found'];
const ITEM_STATUSES = ['active', 'claimed', 'recovered'];
const CLAIM_STATUSES = ['pending', 'approved', 'rejected'];
const ROLES = ['user', 'admin'];

module.exports = { CATEGORIES, ITEM_TYPES, ITEM_STATUSES, CLAIM_STATUSES, ROLES };
