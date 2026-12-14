import mongoose from 'mongoose';

const globalCache = globalThis;

/**
 * Connect to MongoDB Atlas / local instance with serverless connection caching.
 * @returns {Promise<typeof mongoose|null>}
 */
export async function connectDB() {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    console.warn('[DB] MONGODB_URI not set. Skipping database connection.');
    return null;
  }

  if (mongoose.connection.readyState === 1) {
    return mongoose;
  }

  if (!globalCache.__krishiMongoosePromise) {
    globalCache.__krishiMongoosePromise = mongoose
      .connect(uri, {
        bufferCommands: false,
      })
      .then((conn) => {
        console.log(`[DB] Connected to MongoDB: ${conn.connection.host}`);
        return conn;
      })
      .catch((err) => {
        globalCache.__krishiMongoosePromise = null;
        throw err;
      });
  }

  try {
    return await globalCache.__krishiMongoosePromise;
  } catch (error) {
    console.error('[DB] Connection failed:', error.message);
    if (!process.env.VERCEL) {
      process.exit(1);
    }
    throw error;
  }
}
