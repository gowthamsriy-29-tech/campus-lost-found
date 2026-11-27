const mongoose = require('mongoose');
const config = require('./config');

/**
 * Connect to MongoDB with Mongoose.
 * Fails fast with a readable message instead of silently running without a database.
 */
const connectDB = async () => {
  mongoose.set('strictQuery', true);

  try {
    const conn = await mongoose.connect(config.mongoUri, {
      serverSelectionTimeoutMS: 10000,
    });

    console.log(`[db] MongoDB connected: ${conn.connection.host}/${conn.connection.name}`);

    mongoose.connection.on('error', (err) => {
      console.error('[db] MongoDB connection error:', err.message);
    });

    mongoose.connection.on('disconnected', () => {
      console.warn('[db] MongoDB disconnected');
    });

    return conn;
  } catch (error) {
    console.error('[db] Could not connect to MongoDB.');
    console.error(`[db] URI: ${config.mongoUri.replace(/\/\/[^@]*@/, '//<credentials>@')}`);
    console.error(`[db] Reason: ${error.message}`);
    console.error('[db] Start MongoDB locally (mongod / "MongoDB Compass") or set MONGO_URI in .env to your Atlas connection string.');
    throw error;
  }
};

module.exports = connectDB;
