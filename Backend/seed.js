const mongoose = require("mongoose");
const Seat = require("./models/Seat");

const MONGO_URI = "mongodb://localhost:27017/library-seats";

async function seed() {
  try {
    // Connect to MongoDB
    await mongoose.connect(MONGO_URI, {
      useNewUrlParser: true,
      useUnifiedTopology: true,
    });
    console.log("Connected to MongoDB");

    // Clear existing seats
    await Seat.deleteMany();
    console.log("Existing seats cleared");

    // Create 25 seats
    const seats = [];
    for (let i = 1; i <= 25; i++) {
      seats.push({
        number: i,
        isBooked: false,
        bookedBy: null,
      });
    }

    // Insert seats into DB
    await Seat.insertMany(seats);
    console.log("Seats seeded successfully.");
  } catch (err) {
    console.error("Seeding failed:", err);
  } finally {
    // Properly close the connection
    await mongoose.connection.close();
    console.log("MongoDB connection closed");
  }
}

seed();
