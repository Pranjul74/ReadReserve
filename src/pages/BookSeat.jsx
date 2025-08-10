import React, { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import axios from "axios";

const API_BASE = import.meta.env.VITE_API_BASE || "http://localhost:5000/api";

export default function BookSeat() {
  const { seatId } = useParams();
  const navigate = useNavigate();

  const [seat, setSeat] = useState(null);
  const [userName, setUserName] = useState("");
  const [startTime, setStartTime] = useState("");
  const [endTime, setEndTime] = useState("");
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState(null);

  useEffect(() => {
    if (!seatId) return;
    axios.get(`${API_BASE}/seats`)
      .then(res => {
        const found = res.data.find(s => s._id === seatId);
        setSeat(found || null);
      })
      .catch(() => setSeat(null));
  }, [seatId]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setMsg(null);

    if (!userName || !startTime || !endTime) {
      setMsg("Please fill all fields.");
      return;
    }

    if (new Date(startTime) >= new Date(endTime)) {
      setMsg("End time must be after start time.");
      return;
    }

    try {
      setLoading(true);
      const payload = {
        userName,
        seatId: seat ? seat._id : seatId,
        startTime: new Date(startTime).toISOString(),
        endTime: new Date(endTime).toISOString(),
      };
      const res = await axios.post(`${API_BASE}/bookings`, payload);
      setMsg("Booking successful!");
      // optionally redirect to home or admin
      setTimeout(() => navigate("/"), 1000);
    } catch (err) {
      setMsg(err?.response?.data?.message || "Booking failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="page">
      <h1>Book Seat</h1>
      {seat ? (
        <div className="selected-seat">
          <p><strong>Seat #{seat.seatNumber}</strong> ({seat.seatType})</p>
        </div>
      ) : seatId ? (
        <p>Loading seat info...</p>
      ) : (
        <p>No specific seat selected — choose from Home.</p>
      )}

      <form className="form" onSubmit={handleSubmit}>
        <label>
          Your name
          <input value={userName} onChange={(e) => setUserName(e.target.value)} />
        </label>

        <label>
          Start time
          <input type="datetime-local" value={startTime} onChange={(e) => setStartTime(e.target.value)} />
        </label>

        <label>
          End time
          <input type="datetime-local" value={endTime} onChange={(e) => setEndTime(e.target.value)} />
        </label>

        <div className="form-actions">
          <button type="submit" disabled={loading}>{loading ? "Booking..." : "Book Now"}</button>
          <button type="button" className="cancel" onClick={() => navigate(-1)}>Cancel</button>
        </div>

        {msg && <p className="message">{msg}</p>}
      </form>
    </div>
  );
}
