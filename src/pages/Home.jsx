import React, { useEffect, useState } from "react";
import { io } from "socket.io-client";
import axios from "axios";

const API_BASE = import.meta.env.VITE_API_BASE || "http://localhost:5000";
const socket = io(API_BASE, {
  transports: ["websocket", "polling"], // ensure fallback works
});

export default function Home() {
  const [seats, setSeats] = useState([]);
  const [selectedSeat, setSelectedSeat] = useState(null); // { id, number }
  const [userName, setUserName] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [showGrid, setShowGrid] = useState(false);

  // Fetch seats from backend
  const fetchSeats = async () => {
    try {
      const res = await axios.get(`${API_BASE}/api/seats`);
      setSeats(res.data);
      setError("");
    } catch (err) {
      setError("Error loading seats.");
      console.error("Fetch seats error:", err);
    }
  };

  // Load seats on grid show
  useEffect(() => {
    if (showGrid) {
      fetchSeats();
    }
  }, [showGrid]);

  // Socket event listener for seat updates
  useEffect(() => {
    const handleSeatUpdated = (updatedSeat) => {
      setSeats((prevSeats) =>
        prevSeats.map((seat) =>
          seat._id === updatedSeat._id ? updatedSeat : seat
        )
      );

      // If selected seat is booked by someone else, reset selection & alert
      if (selectedSeat?.id === updatedSeat._id && updatedSeat.isBooked) {
        alert("Selected seat was booked by someone else!");
        setSelectedSeat(null);
        setUserName("");
      }
    };

    socket.on("seatUpdated", handleSeatUpdated);

    return () => {
      socket.off("seatUpdated", handleSeatUpdated);
    };
  }, [selectedSeat]);

  // Handle seat booking request
  const handleBooking = async () => {
    if (!selectedSeat) {
      setError("Please select a seat.");
      return;
    }
    if (!userName.trim()) {
      setError("Please enter your name.");
      return;
    }

    setLoading(true);
    setError("");

    try {
      const res = await axios.post(`${API_BASE}/api/bookings`, {
        seatNumber: selectedSeat.number,
        userName: userName.trim(),
      });

      if (res.status === 201 || res.status === 200) {
        alert(`Seat #${selectedSeat.number} booked successfully!`);
        setSelectedSeat(null);
        setUserName("");
        fetchSeats();
      }
    } catch (err) {
      console.error("Booking error:", err);
      setError(
        err.response?.data?.message ||
        err.message ||
        "Booking failed. Try again."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ padding: 20, maxWidth: 600, margin: "auto", textAlign: "center" }}>
      <h1>Library Seat Booking</h1>

      {!showGrid ? (
        <button
          onClick={() => setShowGrid(true)}
          style={{
            padding: "15px 30px",
            fontSize: 16,
            backgroundColor: "blue",
            color: "white",
            border: "none",
            borderRadius: 8,
            cursor: "pointer",
            marginTop: 20,
          }}
        >
          Book Your Seat
        </button>
      ) : (
        <>
          <p>Select your seat from the grid below</p>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(5, 80px)",
              gap: 10,
              justifyContent: "center",
              margin: "20px 0",
            }}
          >
            {seats.length === 0 ? (
              <p style={{ gridColumn: "1 / -1" }}>No seats available.</p>
            ) : (
              seats.map((seat) => {
                const isSelected = selectedSeat?.id === seat._id;
                const bgColor = seat.isBooked
                  ? "#d9534f" // red if booked
                  : isSelected
                  ? "#f0ad4e" // orange if selected
                  : "#5cb85c"; // green if available

                return (
                  <div
                    key={seat._id}
                    onClick={() => !seat.isBooked && setSelectedSeat({ id: seat._id, number: seat.number })}
                    style={{
                      height: 60,
                      width: 80,
                      backgroundColor: bgColor,
                      color: "white",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      cursor: seat.isBooked ? "not-allowed" : "pointer",
                      borderRadius: 8,
                      userSelect: "none",
                      transition: "background-color 0.3s ease",
                    }}
                    title={seat.isBooked ? `Booked by: ${seat.bookedBy || "someone"}` : "Available"}
                  >
                    {seat.number}
                  </div>
                );
              })
            )}
          </div>

          {selectedSeat && (
            <div style={{ marginTop: 20, textAlign: "left" }}>
              <h3>Booking Seat #{selectedSeat.number}</h3>
              <input
                type="text"
                placeholder="Enter your name"
                value={userName}
                onChange={(e) => setUserName(e.target.value)}
                disabled={loading}
                style={{ padding: 10, margin: "10px 0", width: "100%", maxWidth: 400 }}
              />
              <button
                onClick={handleBooking}
                disabled={loading}
                style={{
                  padding: "10px 20px",
                  backgroundColor: loading ? "#ccc" : "blue",
                  color: "white",
                  border: "none",
                  borderRadius: 5,
                  cursor: loading ? "not-allowed" : "pointer",
                }}
              >
                {loading ? "Booking..." : "Confirm Booking"}
              </button>
              {error && <p style={{ color: "red", marginTop: 10 }}>{error}</p>}
            </div>
          )}
        </>
      )}
    </div>
  );
}
