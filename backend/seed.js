/**
 * Seed script - populates MongoDB with demo data for the demonstration.
 *
 *   npm run seed
 *
 * It creates:
 *   - 1 administrator
 *   - 3 demo student accounts (synthetic, not real people)
 *   - 12 lost / found reports with generated placeholder images
 *   - 3 claims (pending, approved, rejected) so every status is visible
 *
 * The same function is exported for the server: when AUTO_SEED=true and the
 * items collection is empty, the app seeds itself on first boot (so a free host
 * with no shell can still show a populated demo).
 *
 * WARNING: running this CLI CLEARS the users, items and claims collections first.
 */
const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');

const config = require('./config/config');
const connectDB = require('./config/db');
const User = require('./models/User');
const Item = require('./models/Item');
const Claim = require('./models/Claim');

const SEED_IMAGE_DIR = path.join(__dirname, 'uploads', 'seed');

/* ------------------------- placeholder image factory ---------------------- */
const TONES = {
  Electronics: ['#4f46e5', '#7c3aed'],
  'Mobile Phones': ['#0f766e', '#14b8a6'],
  Wallets: ['#92400e', '#d97706'],
  'ID Cards': ['#1e3a8a', '#3b82f6'],
  'Books and Notes': ['#9d174d', '#ec4899'],
  Bags: ['#1d4ed8', '#6366f1'],
  Clothing: ['#7e22ce', '#a855f7'],
  Accessories: ['#0e7490', '#06b6d4'],
  Keys: ['#b45309', '#f59e0b'],
  Other: ['#334155', '#64748b'],
};

const escapeXml = (value) =>
  String(value).replace(/[<>&'"]/g, (char) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' }[char]));

/** Build a clean gradient card image so the demo never depends on external images. */
const buildPlaceholderSvg = (title, category) => {
  const [from, to] = TONES[category] || TONES.Other;
  const initials = category
    .split(' ')
    .map((word) => word[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
  return `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600" viewBox="0 0 800 600" role="img" aria-label="${escapeXml(title)}">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${from}"/>
      <stop offset="100%" stop-color="${to}"/>
    </linearGradient>
  </defs>
  <rect width="800" height="600" fill="url(#g)"/>
  <circle cx="660" cy="120" r="190" fill="#ffffff" opacity="0.08"/>
  <circle cx="120" cy="520" r="150" fill="#ffffff" opacity="0.07"/>
  <rect x="80" y="190" width="200" height="200" rx="48" fill="#ffffff" opacity="0.16"/>
  <text x="180" y="322" font-family="Inter, Segoe UI, Arial, sans-serif" font-size="86" font-weight="700"
        fill="#ffffff" text-anchor="middle" opacity="0.95">${initials}</text>
  <text x="80" y="500" font-family="Inter, Segoe UI, Arial, sans-serif" font-size="34" font-weight="600"
        fill="#ffffff" opacity="0.92">${escapeXml(category)}</text>
</svg>`;
};

const writeSeedImage = (slug, title, category) => {
  fs.mkdirSync(SEED_IMAGE_DIR, { recursive: true });
  const file = `${slug}.svg`;
  fs.writeFileSync(path.join(SEED_IMAGE_DIR, file), buildPlaceholderSvg(title, category), 'utf8');
  return `/uploads/seed/${file}`;
};

/* ---------------------------------- data ---------------------------------- */
const STUDENTS = [
  { key: 'aarav', name: 'Aarav Sharma', email: 'aarav.sharma@saiuniversity.edu.in', studentId: 'SAI2023001' },
  { key: 'diya', name: 'Diya Menon', email: 'diya.menon@saiuniversity.edu.in', studentId: 'SAI2023014' },
  { key: 'rohan', name: 'Rohan Verma', email: 'rohan.verma@saiuniversity.edu.in', studentId: 'SAI2022087' },
];

const ITEMS = [
  {
    slug: 'black-wallet',
    itemName: 'Black Leather Wallet',
    category: 'Wallets',
    description:
      'Black bi-fold leather wallet with two ATM cards, a metro card and roughly ₹400 in cash inside. Lost somewhere between the library entrance and the reading room.',
    location: 'Central Library',
    date: '2026-11-24',
    type: 'lost',
    owner: 'aarav',
    additionalDetails: 'There is a small tear on the inner coin pocket. My college bus pass is also inside.',
  },
  {
    slug: 'samsung-phone',
    itemName: 'Samsung Galaxy A54 (Black)',
    category: 'Mobile Phones',
    description:
      'Black Samsung Galaxy A54 with a transparent back cover and a cracked corner on the screen protector. Found on a table near the canteen counter.',
    location: 'Main Canteen',
    date: '2026-11-25',
    type: 'found',
    owner: 'diya',
    additionalDetails: 'Phone is switched off and kept safely with the canteen supervisor until claimed.',
  },
  {
    slug: 'student-id-card',
    itemName: 'Student ID Card - CSE 2nd Year',
    category: 'ID Cards',
    description:
      'Sai University student ID card in a blue lanyard. The photo is visible and the card belongs to a second year CSE student.',
    location: 'Sports Complex',
    date: '2026-11-26',
    type: 'found',
    owner: 'rohan',
    additionalDetails: 'Handed over to the security desk at the sports complex after the match.',
  },
  {
    slug: 'laptop-charger',
    itemName: 'Dell Laptop Charger (65W)',
    category: 'Electronics',
    description:
      'Original Dell 65W charger with a white cable and a small blue tape mark near the plug. Left behind in the last bench of the classroom.',
    location: 'Lecture Hall Block B',
    date: '2026-11-22',
    type: 'lost',
    owner: 'aarav',
    additionalDetails: 'The cable has a fold mark near the adapter end.',
  },
  {
    slug: 'blue-backpack',
    itemName: 'Blue Wildcraft Backpack',
    category: 'Bags',
    description:
      'Navy blue Wildcraft backpack with two side pockets, a broken left zip pull and a yellow keychain hanging from the top handle.',
    location: 'Bus Bay near Main Gate',
    date: '2026-11-23',
    type: 'lost',
    owner: 'diya',
    additionalDetails: 'Contains a data structures textbook and a spiral notebook.',
  },
  {
    slug: 'water-bottle',
    itemName: 'Steel Water Bottle (Milton 1L)',
    category: 'Other',
    description:
      'Silver Milton stainless steel bottle, 1 litre, with a black cap. There is a small sticker of a football on the body.',
    location: 'Central Library Reading Room',
    date: '2026-11-21',
    type: 'found',
    owner: 'rohan',
    additionalDetails: 'Kept with the library help desk.',
  },
  {
    slug: 'maths-notebook',
    itemName: 'Mathematics Notebook - Discrete Maths',
    category: 'Books and Notes',
    description:
      'Brown spiral notebook labelled "Discrete Mathematics" with hand written graph theory notes and two unit test question papers inside.',
    location: 'Room B-204',
    date: '2026-11-20',
    type: 'lost',
    owner: 'aarav',
    additionalDetails: 'My name is written on the first page in blue ink.',
  },
  {
    slug: 'wireless-earbuds',
    itemName: 'Wireless Earbuds (boAt Airdopes)',
    category: 'Electronics',
    description:
      'White boAt Airdopes truly wireless earbuds in a charging case. Found on a computer table in the second row of the lab.',
    location: 'Computer Lab 2',
    date: '2026-11-19',
    type: 'found',
    owner: 'diya',
    additionalDetails: 'The case has a small scratch on the lid.',
  },
  {
    slug: 'house-keys',
    itemName: 'House Keys with Red Keychain',
    category: 'Keys',
    description:
      'A bunch of three keys on a steel ring with a red plastic keychain shaped like a football. Found near the hostel notice board.',
    location: 'Hostel Block C',
    date: '2026-11-18',
    type: 'lost',
    owner: 'rohan',
    additionalDetails: 'The smallest key is for a bicycle lock.',
  },
  {
    slug: 'titan-watch',
    itemName: 'Titan Wristwatch (Silver)',
    category: 'Accessories',
    description:
      'Silver Titan analog wristwatch with a metal strap and a slightly loose clasp. Found on a desk after the mid-semester examination.',
    location: 'Examination Hall',
    date: '2026-11-17',
    type: 'found',
    owner: 'aarav',
    additionalDetails: 'Submitted to the exam cell and also listed here.',
  },
  {
    slug: 'navy-hoodie',
    itemName: 'Navy Blue Hoodie (Size M)',
    category: 'Clothing',
    description:
      'Plain navy blue hoodie, size M, with a small white logo on the chest. Left on the gallery seats after the inter-department football match.',
    location: 'Sports Complex Ground',
    date: '2026-11-16',
    type: 'lost',
    owner: 'diya',
    additionalDetails: 'There is a pen mark on the left sleeve.',
  },
  {
    slug: 'black-umbrella',
    itemName: 'Black Umbrella (Automatic)',
    category: 'Accessories',
    description:
      'Black automatic folding umbrella with a curved wooden handle. Found in the parking area and already returned to its owner.',
    location: 'Parking Area',
    date: '2026-11-15',
    type: 'found',
    owner: 'rohan',
    additionalDetails: 'Returned to the owner on 26 November 2026.',
    status: 'recovered',
  },
];

const CLAIMS = [
  {
    itemSlug: 'samsung-phone',
    claimant: 'aarav',
    explanation:
      'I lost my black Samsung Galaxy A54 near the canteen on 25 November around lunch time. I was sitting at the corner table with my friends.',
    identifyingDetails: 'The phone has a transparent cover and a cracked screen protector at the bottom right corner. My wallpaper is a photo of a football stadium.',
    additionalInfo: 'I can unlock the phone with my fingerprint and show the IMEI box at the canteen.',
    status: 'pending',
  },
  {
    itemSlug: 'black-umbrella',
    claimant: 'diya',
    explanation:
      'This umbrella is mine. I left it in the parking area on the evening of 15 November after the rain and could not find it later.',
    identifyingDetails: 'Curved wooden handle with my initials "DM" written in white marker under the handle.',
    additionalInfo: 'Already verified in person with the finder.',
    status: 'approved',
  },
  {
    itemSlug: 'student-id-card',
    claimant: 'aarav',
    explanation:
      'I think this ID card might be mine because I lost my card last week near the sports complex during the practice session.',
    identifyingDetails: 'The card should have my roll number printed on the back.',
    additionalInfo: '',
    status: 'rejected',
    reviewNote: 'The card was already returned to the actual owner after physical verification.',
  },
];

/* --------------------------------- seeding -------------------------------- */
/**
 * Populate the database with demo data. Assumes an open Mongoose connection.
 * Used by the CLI below and by the server when AUTO_SEED=true and the
 * items collection is empty (handy on hosts without a shell).
 */
const seedDatabase = async () => {
  console.log('[seed] Clearing users, items and claims...');
  await Promise.all([Claim.deleteMany({}), Item.deleteMany({}), User.deleteMany({})]);

  console.log('[seed] Creating accounts...');
  const admin = await User.create({
    name: config.seed.adminName,
    email: config.seed.adminEmail,
    studentId: config.seed.adminStudentId,
    password: config.seed.adminPassword,
    role: 'admin',
  });

  const students = {};
  for (const student of STUDENTS) {
    // create() (not insertMany) so the bcrypt pre-save hook runs for every account.
    students[student.key] = await User.create({
      name: student.name,
      email: student.email,
      studentId: student.studentId,
      password: config.seed.studentPassword,
      role: 'user',
    });
  }

  console.log('[seed] Creating sample reports and images...');
  const createdItems = {};

  // Inserted oldest first: MongoDB assigns createdAt at insert time, so the last
  // inserted record (Black Leather Wallet) becomes the newest listing.
  const orderedItems = [...ITEMS].reverse();

  for (const data of orderedItems) {
    const image = writeSeedImage(data.slug, data.itemName, data.category);

    const item = await Item.create({
      itemName: data.itemName,
      category: data.category,
      description: data.description,
      location: data.location,
      date: new Date(data.date),
      type: data.type,
      image,
      additionalDetails: data.additionalDetails || '',
      reportedBy: students[data.owner]._id,
      status: data.status || 'active',
    });

    createdItems[data.slug] = item;
  }

  console.log('[seed] Creating sample claims...');
  for (const claim of CLAIMS) {
    const item = createdItems[claim.itemSlug];
    const claimDoc = await Claim.create({
      item: item._id,
      claimant: students[claim.claimant]._id,
      explanation: claim.explanation,
      identifyingDetails: claim.identifyingDetails,
      additionalInfo: claim.additionalInfo,
      status: claim.status,
      reviewedBy: claim.status === 'pending' ? null : admin._id,
      reviewedAt: claim.status === 'pending' ? null : new Date(),
      reviewNote: claim.reviewNote || '',
    });

    if (claim.status === 'approved') {
      await Item.updateOne({ _id: item._id }, { $set: { status: 'recovered' } });
    }

    createdItems[claim.itemSlug] = claimDoc.item || item;
  }

  const [userCount, itemCount, claimCount] = await Promise.all([
    User.countDocuments(),
    Item.countDocuments(),
    Claim.countDocuments(),
  ]);

  console.log('');
  console.log('[seed] Done.');
  console.log(`[seed]   Users : ${userCount} (1 admin + ${userCount - 1} students)`);
  console.log(`[seed]   Items : ${itemCount}`);
  console.log(`[seed]   Claims: ${claimCount}`);
  console.log('');
  console.log('  Demo accounts');
  console.log(`  Admin   : ${config.seed.adminEmail} / ${config.seed.adminPassword}`);
  console.log(`  Student : ${STUDENTS[0].email} / ${config.seed.studentPassword}`);
  console.log(`  Student : ${STUDENTS[1].email} / ${config.seed.studentPassword}`);
  console.log('');

  return { userCount, itemCount, claimCount };
};

// ---------------------------------------------------------------------------
// CLI entry point:  npm run seed
// ---------------------------------------------------------------------------
if (require.main === module) {
  (async () => {
    try {
      await connectDB();
      await seedDatabase();
      await mongoose.disconnect();
      process.exit(0);
    } catch (error) {
      console.error('[seed] Failed:', error.message);
      await mongoose.disconnect();
      process.exit(1);
    }
  })();
}

module.exports = { seedDatabase };
