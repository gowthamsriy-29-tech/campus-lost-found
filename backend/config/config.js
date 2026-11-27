/**
 * Central configuration object.
 * Everything that can change between machines lives in .env, never in the code.
 */
const path = require('path');

// The .env file lives at the PROJECT ROOT (see .env.example). npm runs the backend
// scripts with backend/ as the working directory, so dotenv is pointed at the root
// explicitly. A backend/.env is also supported and takes precedence if you create one.
require('dotenv').config({ path: path.resolve(__dirname, '..', '.env') });
require('dotenv').config({ path: path.resolve(__dirname, '..', '..', '.env') });

const parseList = (value, fallback = []) =>
  String(value || '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
    .length
    ? String(value)
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean)
    : fallback;

const config = {
  env: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT) || 5000,
  mongoUri: process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/campus_lost_found',

  jwtSecret: process.env.JWT_SECRET || 'insecure_development_secret_change_me',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',

  // Registration is restricted to these university email domains.
  universityDomains: parseList(process.env.UNIVERSITY_EMAIL_DOMAIN, ['saiuniversity.edu.in']).map((domain) =>
    domain.toLowerCase().replace(/^@/, '')
  ),

  // Allowed browser origins. Render exposes RENDER_EXTERNAL_URL automatically, so a
  // deployed instance is always allowed to call its own API without extra setup.
  clientOrigins: [
    ...parseList(process.env.CLIENT_ORIGIN, [
      'http://localhost:5000',
      'http://127.0.0.1:5000',
      'http://localhost:5500',
      'http://127.0.0.1:5500',
    ]),
    ...parseList(process.env.RENDER_EXTERNAL_URL, []),
  ],

  maxUploadMb: Number(process.env.MAX_UPLOAD_MB) || 5,

  // When true, an empty database is filled with the demo data on first boot.
  // Useful on hosts that have no shell (Render free plan).
  autoSeed: String(process.env.AUTO_SEED || '').toLowerCase() === 'true',

  seed: {
    adminName: process.env.SEED_ADMIN_NAME || 'Portal Administrator',
    adminEmail: process.env.SEED_ADMIN_EMAIL || 'admin@saiuniversity.edu.in',
    adminStudentId: process.env.SEED_ADMIN_STUDENT_ID || 'ADMIN001',
    adminPassword: process.env.SEED_ADMIN_PASSWORD || 'Admin@12345',
    studentPassword: process.env.SEED_STUDENT_PASSWORD || 'Student@123',
  },
};

if (config.env === 'production' && config.jwtSecret === 'insecure_development_secret_change_me') {
  throw new Error('JWT_SECRET must be set in production (see .env.example)');
}

module.exports = config;
