const mongoose = require('mongoose');

/**
 * Connects to MongoDB using MONGODB_URI from environment variables.
 * Supports both local MongoDB and MongoDB Atlas connection strings.
 */
const connectDB = async (customUri) => {
  const uri = customUri || process.env.MONGODB_URI;

  if (!uri) {
    throw new Error(
      'MONGODB_URI is not set. Copy backend/.env.example to backend/.env and configure your MongoDB connection string.'
    );
  }

  const conn = await mongoose.connect(uri);
  console.log(`MongoDB connected: ${conn.connection.host}/${conn.connection.name}`);
  return conn;
};

module.exports = connectDB;
