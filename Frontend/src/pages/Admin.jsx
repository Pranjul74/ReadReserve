import React, { useEffect, useState } from "react";
import axios from "axios";
import { io } from "socket.io-client";

const API_BASE = import.meta.env.VITE_API_BASE || "http://localhost:5000";

export default function Admin() {
  const [seats, setSeats] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [processingSeats, setProcessingSeats] = useState(new Set());

  const fetchSeats = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await axios.get(`${API_BASE}/api/seats`, {
        timeout: 5000,
        validateStatus: (status) => status < 500,
      });

      const responseData = res.data.data || res.data;

      if (!Array.isArray(responseData)) {
        throw new Error(res.data.message || "Invalid seats data format");
      }

      setSeats(
        responseData.map((seat) => ({
          ...seat,
          isBooked: Boolean(seat.isBooked && seat.bookingId),
        }))
      );
    } catch (err) {
      console.error("Fetch seats error:", err);
      let errorMessage = err.message;

      if (err.response) {
        errorMessage =
          err.response.data?.message || `Server error: ${err.response.status}`;
      } else if (err.code === "ECONNABORTED") {
        errorMessage = "Request timeout. Please try again.";
      }

      setError(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  const handleCancelBooking = async (seatNumber) => {
    const seatToCancel = seats.find((seat) => seat.number === seatNumber);

    if (!seatToCancel) {
      alert(`Seat ${seatNumber} not found in current data`);
      return;
    }

    if (!seatToCancel.isBooked) {
      alert(`Seat ${seatNumber} is not currently booked`);
      return;
    }

    if (!seatToCancel.bookingId) {
      alert(`Booking ID missing for Seat ${seatNumber}. Refreshing data...`);
      await fetchSeats();
      return;
    }

    const confirmCancel = window.confirm(
      `Are you sure you want to cancel booking for Seat ${seatNumber}?`
    );
    if (!confirmCancel) return;

    try {
      setProcessingSeats((prev) => new Set(prev).add(seatNumber));

      // Optimistic UI update
      setSeats((prevSeats) =>
        prevSeats.map((seat) =>
          seat.number === seatNumber
            ? {
                ...seat,
                isBooked: false,
                bookedBy: null,
                bookingId: null,
                bookingTime: null,
                isOptimistic: true,
              }
            : seat
        )
      );

      const res = await axios.put(
        `${API_BASE}/api/bookings/${seatToCancel.bookingId}/cancel`,
        {},
        {
          headers: { "Content-Type": "application/json" },
          validateStatus: (status) => status < 500,
        }
      );

      if (!res.data.success) {
        throw new Error(res.data.message || "Cancellation failed");
      }

      // Final update after successful cancellation
      setSeats((prevSeats) =>
        prevSeats.map((seat) =>
          seat.number === seatNumber
            ? {
                ...seat,
                isBooked: false,
                bookedBy: null,
                bookingId: null,
                bookingTime: null,
                isOptimistic: false,
              }
            : seat
        )
      );
    } catch (err) {
      console.error("Cancel booking error:", err);
      // Revert optimistic update if failed
      await fetchSeats();

      let errorMessage = "Failed to cancel booking";
      if (err.response) {
        switch (err.response.data?.code) {
          case "BOOKING_NOT_FOUND":
            errorMessage = "This booking no longer exists";
            break;
          case "ALREADY_CANCELLED":
            errorMessage = "This booking was already cancelled";
            break;
          default:
            errorMessage = err.response.data?.message || errorMessage;
        }
      }
      setError(errorMessage);
    } finally {
      setProcessingSeats((prev) => {
        const newSet = new Set(prev);
        newSet.delete(seatNumber);
        return newSet;
      });
    }
  };

  useEffect(() => {
    fetchSeats();

    const socket = io(API_BASE, {
      reconnectionAttempts: 5,
      reconnectionDelay: 1000,
    });

    socket.on("connect", () => {
      console.log("Connected to WebSocket server");
    });

    socket.on("seatUpdated", (seatData) => {
      setSeats((prevSeats) =>
        prevSeats.map((seat) =>
          seat.number === seatData.seatNumber && !seat.isOptimistic
            ? {
                ...seat,
                isBooked:
                  seatData.isBooked !== undefined
                    ? seatData.isBooked
                    : seat.isBooked,
                bookingId:
                  seatData.bookingId !== undefined
                    ? seatData.bookingId
                    : seat.bookingId,
                bookedBy:
                  seatData.bookedBy !== undefined
                    ? seatData.bookedBy
                    : seat.bookedBy,
                bookingTime:
                  seatData.bookingTime !== undefined
                    ? seatData.bookingTime
                    : seat.bookingTime,
              }
            : seat
        )
      );
    });

    socket.on("connect_error", (err) => {
      console.error("WebSocket connection error:", err);
    });

    const syncInterval = setInterval(fetchSeats, 300000);

    return () => {
      socket.disconnect();
      clearInterval(syncInterval);
    };
  }, []);

  return (
    <div
      style={{
        maxWidth: "1200px",
        margin: "0 auto",
        padding: "20px",
        fontFamily: "Arial, sans-serif",
      }}
    >
      <h1
        style={{
          marginBottom: "20px",
          textAlign: "center",
          color: "#333",
        }}
      >
        Seat Management Dashboard
      </h1>

      {loading && (
        <div
          style={{
            textAlign: "center",
            padding: "40px",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
          }}
        >
          <div
            style={{
              border: "4px solid #f3f3f3",
              borderTop: "4px solid #3498db",
              borderRadius: "50%",
              width: "40px",
              height: "40px",
              animation: "spin 1s linear infinite",
              marginBottom: "15px",
            }}
          />
          <p>Loading seat data...</p>
        </div>
      )}

      {error && (
        <div
          style={{
            backgroundColor: "#ffebee",
            borderLeft: "4px solid #f44336",
            padding: "15px",
            marginBottom: "20px",
            borderRadius: "4px",
          }}
        >
          <h3
            style={{
              marginTop: 0,
              color: "#d32f2f",
            }}
          >
            Error Loading Data
          </h3>
          <p style={{ marginBottom: "15px" }}>{error}</p>
          <button
            onClick={fetchSeats}
            style={{
              backgroundColor: "#4caf50",
              color: "white",
              border: "none",
              padding: "8px 16px",
              borderRadius: "4px",
              cursor: "pointer",
              fontSize: "14px",
            }}
          >
            Retry
          </button>
        </div>
      )}

      {!loading && !error && (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))",
            gap: "20px",
            marginTop: "20px",
          }}
        >
          {seats.map((seat) => {
            const isProcessing = processingSeats.has(seat.number);

            // Button disable logic: disable only if processing or seat is not booked
            const disableCancelButton = isProcessing || !seat.isBooked;

            return (
              <div
                key={seat.number}
                style={{
                  backgroundColor: seat.isBooked ? "#fff8e1" : "#e8f5e9",
                  border: "1px solid",
                  borderColor: seat.isBooked ? "#ffc107" : "#4caf50",
                  borderRadius: "8px",
                  padding: "20px",
                  boxShadow: "0 2px 4px rgba(0,0,0,0.1)",
                  transition: "transform 0.2s",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    marginBottom: "15px",
                  }}
                >
                  <h3
                    style={{
                      margin: 0,
                      color: seat.isBooked ? "#ff8f00" : "#2e7d32",
                    }}
                  >
                    Seat {seat.number}
                  </h3>
                  <span
                    style={{
                      backgroundColor: seat.isBooked ? "#ffc107" : "#4caf50",
                      color: "white",
                      padding: "4px 8px",
                      borderRadius: "12px",
                      fontSize: "12px",
                      fontWeight: "bold",
                    }}
                  >
                    {seat.isBooked ? "BOOKED" : "AVAILABLE"}
                  </span>
                </div>

                {seat.isBooked && (
                  <>
                    <div style={{ marginBottom: "8px" }}>
                      <strong>User:</strong> {seat.bookedBy || "Unknown"}
                    </div>
                    <div
                      style={{
                        marginBottom: "15px",
                        fontSize: "14px",
                        color: "#666",
                      }}
                    >
                      <strong>Booked at:</strong>{" "}
                      {seat.bookingTime
                        ? new Date(seat.bookingTime).toLocaleString()
                        : "Unknown time"}
                    </div>
                  </>
                )}

                <button
                  onClick={() => handleCancelBooking(seat.number)}
                  disabled={disableCancelButton}
                  style={{
                    width: "100%",
                    backgroundColor: disableCancelButton
                      ? "#9e9e9e"
                      : "#f44336",
                    color: "white",
                    border: "none",
                    padding: "10px",
                    borderRadius: "4px",
                    cursor: disableCancelButton ? "not-allowed" : "pointer",
                    transition: "background-color 0.3s",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    marginTop: "10px",
                  }}
                >
                  {isProcessing ? (
                    <>
                      <span style={{ marginRight: "8px" }}>⏳</span>
                      Processing...
                    </>
                  ) : seat.isBooked ? (
                    "Cancel Booking"
                  ) : (
                    "No Booking"
                  )}
                </button>
              </div>
            );
          })}
        </div>
      )}

      <style>{`
        @keyframes spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
}
