const mongoose = require('mongoose');
require('dotenv').config();

const connectDB = async () => {
  // Configuration options
  const mongoUri = process.env.MONGO_URI || 'mongodb://localhost:27017/readreserve';
  const options = {
    useNewUrlParser: true,
    useUnifiedTopology: true,
    serverSelectionTimeoutMS: 5000, // 5 seconds timeout for server selection
    socketTimeoutMS: 45000, // 45 seconds socket timeout
    maxPoolSize: 10, // Maximum number of connections in pool
    retryWrites: true,
    retryReads: true,
    appName: 'ReadReserveApp' // Identify your app in MongoDB logs
  };

  try {
    console.log('Attempting MongoDB connection...');
    
    // Enable debug mode in development
    if (process.env.NODE_ENV === 'development') {
      mongoose.set('debug', (collectionName, method, query, doc) => {
        console.log(`MongoDB: ${collectionName}.${method}`, {
          query,
          doc
        });
      });
    }

    // Connection events
    mongoose.connection.on('connecting', () => {
      console.log('Connecting to MongoDB...');
    });

    mongoose.connection.on('connected', () => {
      console.log('MongoDB connected');
    });

    mongoose.connection.on('disconnected', () => {
      console.warn('MongoDB disconnected');
    });

    mongoose.connection.on('reconnected', () => {
      console.log('MongoDB reconnected');
    });

    mongoose.connection.on('error', (error) => {
      console.error('MongoDB connection error:', error);
    });

    // Actual connection attempt
    await mongoose.connect(mongoUri, options);
    
    console.log(`MongoDB connected to: ${mongoose.connection.host}`);
    console.log(`Database name: ${mongoose.connection.name}`);
    
  } catch (error) {
    console.error('MongoDB connection failed:', {
      error: error.message,
      stack: error.stack,
      time: new Date().toISOString(),
      connectionUri: mongoUri.replace(/\/\/[^@]+@/, '//***:***@') // Hide credentials in logs
    });

    // Graceful shutdown in production
    if (process.env.NODE_ENV === 'production') {
      process.exit(1);
    } else {
      throw error; // Rethrow for testing purposes
    }
  }
};

module.exports = connectDB;