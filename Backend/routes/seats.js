const express = require('express');
const router = express.Router();
const Seat = require('../models/Seat');
const Booking = require('../models/Booking');
const { CACHE_TTL } = require('../config');
const cache = require('../middleware/cache');
const { performance } = require('perf_hooks');

const BOOKING_WINDOW_HOURS = 24;
const DEFAULT_SEAT_TYPE = 'standard';

router.get('/', cache(CACHE_TTL), async (req, res) => {
  const startTime = performance.now();

  try {
    // Fetch seats and active bookings simultaneously
    const [seats, activeBookings] = await Promise.all([
      Seat.find().sort({ number: 1 }).lean(),
      Booking.find({
        status: 'active',
        bookingTime: {
          $gte: new Date(Date.now() - BOOKING_WINDOW_HOURS * 60 * 60 * 1000)
        }
      }).sort({ bookingTime: -1 }).lean()
    ]);

    // Map seat number to latest valid booking
    const seatBookingMap = new Map();
    activeBookings.forEach(booking => {
      if (!seatBookingMap.has(booking.seatNumber) && booking._id) {
        seatBookingMap.set(booking.seatNumber, booking);
      }
    });

    const seatsWithStatus = seats.map(seat => {
      const booking = seatBookingMap.get(seat.number);
      const isBooked = Boolean(booking && booking._id && booking.status === 'active');

      return {
        number: seat.number,
        isBooked,
        bookedBy: isBooked ? booking.userName : null,
        bookingId: isBooked ? booking._id.toString() : null,
        bookingTime: isBooked ? booking.bookingTime.toISOString() : null,
        seatType: seat.type || DEFAULT_SEAT_TYPE,
        seatId: seat._id.toString(),
        lastUpdated: seat.updatedAt?.toISOString() || new Date().toISOString()
      };
    });

    const processingTime = ((performance.now() - startTime) / 1000).toFixed(3);

    res.status(200).json({
      success: true,
      data: seatsWithStatus,
      meta: {
        count: seatsWithStatus.length,
        booked: seatsWithStatus.filter(s => s.isBooked).length,
        available: seatsWithStatus.filter(s => !s.isBooked).length,
        bookingWindowHours: BOOKING_WINDOW_HOURS
      },
      timings: {
        processing: `${processingTime}s`,
        timestamp: new Date().toISOString()
      }
    });

  } catch (err) {
    console.error('[Seats Route] Error:', {
      message: err.message,
      stack: process.env.NODE_ENV === 'development' ? err.stack : undefined,
      timestamp: new Date().toISOString()
    });

    res.status(500).json({
      success: false,
      message: 'Failed to fetch seat data',
      error: process.env.NODE_ENV === 'development' ? {
        name: err.name,
        message: err.message,
        stack: err.stack
      } : undefined,
      timestamp: new Date().toISOString()
    });
  }
});

module.exports = router;
