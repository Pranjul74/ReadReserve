import React, { useEffect, useState } from "react";

export default function Confirmation() {
  const [seats, setSeats] = useState([]);
  const [selectedSeat, setSelectedSeat] = useState(null);

  // Fake seats for now (replace with API later)
  useEffect(() => {
    const fakeSeats = [];
    for (let i = 1; i <= 40; i++) {
      fakeSeats.push({
        _id: i,
        number: i,
        isBooked: i % 7 === 0, // every 7th seat booked
        bookedBy: i % 7 === 0 ? "User" + i : null,
      });
    }
    setSeats(fakeSeats);
  }, []);

  const handleSeatClick = (seat) => {
    if (seat.isBooked) return; // can't select booked
    setSelectedSeat(seat.number);
  };

  return (
    <div style={{ padding: 20, textAlign: "center" }}>
      <h1>Library Seat Booking</h1>
      <p>Select your seat from the grid below</p>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(8, 1fr)",
          gap: 10,
          maxWidth: 600,
          margin: "20px auto",
        }}
      >
        {seats.map((seat) => {
          const isSelected = selectedSeat === seat.number;
          const bg = seat.isBooked
            ? "red"
            : isSelected
            ? "orange"
            : "green";
          return (
            <div
              key={seat._id}
              onClick={() => handleSeatClick(seat)}
              style={{
                background: bg,
                color: "white",
                padding: "15px 0",
                borderRadius: 8,
                cursor: seat.isBooked ? "not-allowed" : "pointer",
              }}
            >
              {seat.number}
            </div>
          );
        })}
      </div>

      {selectedSeat && (
        <p style={{ marginTop: 20 }}>
          You selected seat #{selectedSeat}
        </p>
      )}
    </div>
  );
}
