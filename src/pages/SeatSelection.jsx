import React, { useEffect, useState } from "react";
import io from "socket.io-client";
import axios from "axios";

const socket = io("http://localhost:5000");

export default function SeatSelection() {
  const [seats, setSeats] = useState([]);
  const [selectedSeat, setSelectedSeat] = useState(null);
  const [name, setName] = useState("");
  const [time, setTime] = useState("");

  useEffect(() => {
    // Initial fetch
    axios.get("http://localhost:5000/api/seats").then((res) => {
      setSeats(res.data);
    });

    // Listen for real-time updates
    socket.on("seat-updated", (updatedSeats) => {
      setSeats(updatedSeats);
    });

    return () => socket.off("seat-updated");
  }, []);

  const bookSeat = async () => {
    if (!selectedSeat || !name || !time) {
      alert("Please fill all fields");
      return;
    }
    await axios.post("http://localhost:5000/api/bookings", {
      seatId: selectedSeat,
      name,
      time
    });
    setSelectedSeat(null);
    setName("");
    setTime("");
  };

  return (
    <div>
      <h2>Select Your Seat</h2>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(5, 60px)", gap: "10px" }}>
        {seats.map((seat) => (
          <div
            key={seat._id}
            onClick={() => !seat.isBooked && setSelectedSeat(seat._id)}
            style={{
              width: "60px",
              height: "60px",
              background: seat.isBooked ? "red" : (seat._id === selectedSeat ? "yellow" : "green"),
              cursor: seat.isBooked ? "not-allowed" : "pointer"
            }}
          >
            {seat.number}
          </div>
        ))}
      </div>

      {selectedSeat && (
        <div style={{ marginTop: "20px" }}>
          <h3>Booking Seat #{selectedSeat}</h3>
          <input
            placeholder="Your Name"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <input
            placeholder="Time in Hours"
            type="number"
            value={time}
            onChange={(e) => setTime(e.target.value)}
          />
          <button onClick={bookSeat}>Confirm Booking</button>
        </div>
      )}
    </div>
  );
}
