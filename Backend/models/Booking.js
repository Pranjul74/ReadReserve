const express = require('express');
const mongoose = require('mongoose');
const router = express.Router();
const Booking = require('../models/Booking');
const Seat = require('../models/Seat');

const withTransaction = async (fn, operationName = 'operation', retries = 3) => {
  const session = await mongoose.startSession();
  
  try {
    for (let i = 0; i < retries; i++) {
      try {
        session.startTransaction();
        const result = await fn(session);
        await session.commitTransaction();
        return result;
      } catch (error) {
        await session.abortTransaction();
        if (i === retries - 1 || !error.retryable) throw error;
        await new Promise(resolve => setTimeout(resolve, 100 * Math.pow(2, i)));
      }
    }
  } finally {
    session.endSession();
  }
};

router.put('/:id/cancel', express.json(), async (req, res) => {
  const { id } = req.params;
  
  try {
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid booking ID format',
        code: 'INVALID_ID'
      });
    }

    // Pre-transaction validation
    const existingBooking = await Booking.findById(id).lean();
    if (!existingBooking) {
      return res.status(404).json({
        success: false,
        message: 'Booking not found',
        code: 'BOOKING_NOT_FOUND'
      });
    }

    if (existingBooking.status === 'cancelled') {
      return res.status(400).json({
        success: false,
        message: 'Booking already cancelled',
        code: 'ALREADY_CANCELLED'
      });
    }

    const existingSeat = await Seat.findOne({
      number: existingBooking.seatNumber,
      bookingId: existingBooking._id
    }).lean();

    if (!existingSeat) {
      return res.status(400).json({
        success: false,
        message: 'Seat booking mismatch - seat not found or already cancelled',
        code: 'SEAT_BOOKING_MISMATCH'
      });
    }

    const cancelledBooking = await withTransaction(async (session) => {
      // Reload documents in session
      const booking = await Booking.findById(id).session(session);
      const seat = await Seat.findOne({
        number: booking.seatNumber,
        bookingId: booking._id
      }).session(session);

      if (!seat) {
        const err = new Error('Seat not found with matching booking ID');
        err.code = 'SEAT_NOT_FOUND';
        throw err;
      }

      // Update seat
      seat.isBooked = false;
      seat.bookedBy = null;
      seat.bookingId = null;
      seat.bookingTime = null;
      seat.lastUpdated = new Date();
      await seat.save({ session });

      // Update booking
      booking.status = 'cancelled';
      booking.cancelledAt = new Date();
      await booking.save({ session });

      return booking;
    }, 'bookingCancellation');

    // Emit real-time update
    const io = req.app.get('io');
    if (io) {
      io.emit('seatUpdated', {
        seatNumber: cancelledBooking.seatNumber,
        isBooked: false,
        bookingId: null,
        bookedBy: null,
        bookingTime: null,
        updatedAt: new Date()
      });
    }

    res.status(200).json({
      success: true,
      data: {
        bookingId: cancelledBooking._id,
        seatNumber: cancelledBooking.seatNumber,
        status: cancelledBooking.status,
        cancelledAt: cancelledBooking.cancelledAt
      }
    });

  } catch (error) {
    const statusCode = error.status || 500;
    res.status(statusCode).json({
      success: false,
      message: error.message || 'Failed to cancel booking',
      code: error.code || 'INTERNAL_ERROR',
      details: process.env.NODE_ENV === 'development' ? {
        stack: error.stack
      } : undefined
    });
  }
});

module.exports = router;