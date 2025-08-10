import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { io } from 'socket.io-client';

// Base API URL
const API = import.meta.env.VITE_API_BASE || 'http://localhost:5000';

// Initialize socket connection
const socket = io(API);

export default function SeatGrid() {
  const [seats, setSeats] = useState([]);
  const [selectedSeat, setSelectedSeat] = useState(null);
  const [name, setName] = useState('');
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState('');

  // Fetch seats from backend
  const fetchSeats = async () => {
    try {
      const res = await axios.get(`${API}/api/seats`);
      setSeats(res.data);
      setMsg('');
    } catch (err) {
      console.error('Fetch seats error:', err);
      setMsg('Failed to load seats. Please try again later.');
    }
  };

  useEffect(() => {
    fetchSeats();

    // Listen to seat update events
    socket.on('seatUpdated', (updatedSeat) => {
      setSeats((prevSeats) =>
        prevSeats.map((seat) =>
          seat._id === updatedSeat._id ? updatedSeat : seat
        )
      );
    });

    return () => {
      socket.off('seatUpdated');
    };
  }, []);

  const availableCount = seats.filter((seat) => !seat.isBooked).length;

  const handleSeatClick = (seat) => {
    if (seat.isBooked) return; // Ignore booked seats
    setSelectedSeat(seat.number);
    setMsg('');
  };

  const handleConfirm = async () => {
    if (!selectedSeat) {
      setMsg('Please select a seat first.');
      return;
    }
    if (!name.trim()) {
      setMsg('Please enter your name.');
      return;
    }

    try {
      setLoading(true);
      setMsg('');

      const res = await axios.post(`${API}/api/seats/book`, {
        seatNumber: selectedSeat,
        bookedBy: name.trim(),
      });

      if (res.data?.success) {
        setMsg(`Seat ${selectedSeat} booked successfully.`);
        setName('');
        setSelectedSeat(null);
        // Seats will update via socket event
      } else {
        setMsg(res.data?.error || 'Booking failed.');
      }
    } catch (err) {
      console.error(err);
      setMsg(err.response?.data?.error || 'Booking failed. Please try again later.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ maxWidth: 600, margin: 'auto', padding: 20 }}>
      <div style={{ marginBottom: 15, fontWeight: 'bold' }}>
        Available Seats: {availableCount}
      </div>

      <div
        role="grid"
        aria-label="Library Seat Selection"
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(5, 1fr)',
          gap: 12,
          marginBottom: 20,
        }}
      >
        {seats.length === 0 && <p>No seats found.</p>}

        {seats.map((seat) => {
          const isSelected = selectedSeat === seat.number;
          return (
            <div
              key={seat._id}
              onClick={() => handleSeatClick(seat)}
              role="button"
              aria-pressed={isSelected}
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  handleSeatClick(seat);
                }
              }}
              style={{
                padding: '15px 0',
                borderRadius: 8,
                backgroundColor: seat.isBooked
                  ? '#d9534f' // red
                  : isSelected
                  ? '#f0ad4e' // orange
                  : '#5cb85c', // green
                color: 'white',
                fontWeight: 600,
                fontSize: 20,
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'center',
                alignItems: 'center',
                cursor: seat.isBooked ? 'not-allowed' : 'pointer',
                userSelect: 'none',
                boxShadow: isSelected ? '0 0 8px 2px #f0ad4e' : 'none',
                transition: 'background-color 0.3s, box-shadow 0.3s',
              }}
            >
              <div>{seat.number}</div>
              {seat.isBooked && seat.bookedBy && (
                <small style={{ fontWeight: 'normal', marginTop: 6 }}>
                  by {seat.bookedBy}
                </small>
              )}
            </div>
          );
        })}
      </div>

      {selectedSeat && (
        <div style={{ marginBottom: 15 }}>
          <h3>Booking Seat #{selectedSeat}</h3>
          <input
            type="text"
            placeholder="Your name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            style={{
              padding: 10,
              marginRight: 10,
              width: '60%',
              maxWidth: 300,
              fontSize: 16,
              borderRadius: 5,
              border: '1px solid #ccc',
            }}
            disabled={loading}
          />
          <button
            onClick={handleConfirm}
            disabled={loading}
            style={{
              padding: '10px 20px',
              backgroundColor: loading ? '#6c757d' : '#007bff',
              color: 'white',
              border: 'none',
              borderRadius: 5,
              cursor: loading ? 'not-allowed' : 'pointer',
              fontSize: 16,
            }}
          >
            {loading ? 'Booking...' : 'Confirm Booking'}
          </button>
        </div>
      )}

      {msg && (
        <div
          style={{
            marginTop: 10,
            padding: 10,
            backgroundColor: '#f8d7da',
            color: '#721c24',
            borderRadius: 5,
          }}
          role="alert"
        >
          {msg}
        </div>
      )}
    </div>
  );
}
