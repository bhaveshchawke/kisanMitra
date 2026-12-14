import mongoose from 'mongoose';

/**
 * Connect to MongoDB Atlas / local instance.
 * @returns {Promise<void>}
 */
export async function connectDB() {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    console.warn('[DB] MONGODB_URI not set. Skipping database connection.');
    return;
  }

  try {
    await mongoose.connect(uri);
    console.log(`[DB] Connected to MongoDB: ${mongoose.connection.host}`);
  } catch (error) {
    console.error('[DB] Connection failed:', error.message);
    process.exit(1);
  }
}
