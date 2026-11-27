/**
 * Campus Lost & Found - Sai University
 * Express + MongoDB (Mongoose) REST API and static file server for the frontend.
 *
 *   npm run dev    -> nodemon with auto restart
 *   npm start      -> production style start
 */
const path = require('path');
const fs = require('fs');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');

const config = require('./config/config');
const connectDB = require('./config/db');
const { notFound, errorHandler } = require('./middleware/errorHandler');

const authRoutes = require('./routes/authRoutes');
const itemRoutes = require('./routes/itemRoutes');
const claimRoutes = require('./routes/claimRoutes');
const adminRoutes = require('./routes/adminRoutes');
const statsRoutes = require('./routes/statsRoutes');

const app = express();
const FRONTEND_DIR = path.join(__dirname, '..', 'frontend');
const UPLOAD_DIR = path.join(__dirname, 'uploads');

// Make sure the upload folder exists even before the first upload.
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

/* ------------------------------- middleware ------------------------------- */
app.use(
  helmet({
    // The pages load Google Fonts and inline SVG icons, so the strict default
    // policy is disabled. Everything else from Helmet stays on.
    contentSecurityPolicy: false,
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);

app.use(
  cors({
    origin(origin, callback) {
      // Allow same-origin / curl / Postman (no Origin header) and the configured origins.
      if (!origin || config.clientOrigins.includes(origin)) return callback(null, true);
      return callback(null, false);
    },
  })
);

app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));

if (config.env === 'development') app.use(morgan('dev'));

/* ---------------------------------- routes -------------------------------- */
app.use('/uploads', express.static(UPLOAD_DIR, { maxAge: '1d' }));

app.get('/api/health', (_req, res) =>
  res.json({
    success: true,
    message: 'Campus Lost & Found API is running',
    environment: config.env,
    time: new Date().toISOString(),
  })
);

app.use('/api/auth', authRoutes);
app.use('/api/items', itemRoutes);
app.use('/api/claims', claimRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/stats', statsRoutes);

// The frontend is served by Express so the whole project runs with ONE command.
app.use(express.static(FRONTEND_DIR));
app.get('/', (_req, res) => res.sendFile(path.join(FRONTEND_DIR, 'index.html')));

/* -------------------------------- error flow ------------------------------ */
app.use('/api', notFound); // unknown API route -> JSON 404
app.use(notFound); // unknown page
app.use(errorHandler); // single JSON error handler

/* --------------------------------- startup -------------------------------- */
/**
 * When AUTO_SEED=true, fill an empty database with the demo data.
 * Nothing is ever deleted: it only runs when the items collection is empty.
 */
const autoSeedIfEmpty = async () => {
  if (!config.autoSeed) return;

  const Item = require('./models/Item');
  const existing = await Item.countDocuments();

  if (existing > 0) {
    console.log(`[seed] AUTO_SEED is on but the database already has ${existing} items - skipping.`);
    return;
  }

  const { seedDatabase } = require('./seed');
  console.log('[seed] AUTO_SEED is on and the database is empty - loading demo data...');
  await seedDatabase();
};

const startServer = async () => {
  try {
    await connectDB();
    await autoSeedIfEmpty();

    const server = app.listen(config.port, () => {
      console.log('');
      console.log('  Campus Lost & Found - Sai University');
      console.log(`  API      : http://localhost:${config.port}/api`);
      console.log(`  Frontend : http://localhost:${config.port}`);
      console.log(`  Mode     : ${config.env}`);
      console.log(`  Domains  : @${config.universityDomains.join(', @')}`);
      console.log('');
    });

    const shutdown = async (signal) => {
      console.log(`\n[server] ${signal} received, closing...`);
      server.close(() => process.exit(0));
    };

    process.on('SIGINT', () => shutdown('SIGINT'));
    process.on('SIGTERM', () => shutdown('SIGTERM'));
  } catch (error) {
    console.error('[server] Startup failed:', error.message);
    process.exit(1);
  }
};

process.on('unhandledRejection', (reason) => {
  console.error('[server] Unhandled promise rejection:', reason);
});

if (require.main === module) startServer();

module.exports = { app, startServer };
