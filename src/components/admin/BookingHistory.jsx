import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { ArrowLeft, Inbox, Loader2, AlertCircle } from 'lucide-react';
import { formatDate, formatBookingTimeRange } from '../../utils/time';
import './Admin.css';

const BookingHistory = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [bookings, setBookings] = useState([]);
  const [parkingArea, setParkingArea] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('all');

  const fetchData = useCallback(async () => {
    try {
      const [pr, br] = await Promise.all([
        axios.get(`/api/parking/${id}`),
        axios.get(`/api/booking/parking/${id}`)
      ]);
      setParkingArea(pr.data);
      setBookings(br.data);
      setError('');
    } catch (err) {
      console.error('Failed to fetch data:', err);
      setError(err.response?.data?.message || 'Failed to load booking history.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    const initialTimer = setTimeout(() => {
      fetchData();
    }, 0);
    const interval = setInterval(fetchData, 10000);
    return () => {
      clearTimeout(initialTimer);
      clearInterval(interval);
    };
  }, [fetchData]);

  const filteredBookings = bookings.filter((b) => filter === 'all' || b.status === filter);
  const netRevenue = Math.round(
    bookings.reduce((s, b) => s + ((b.amount || 0) - (b.refundAmount || 0)), 0) * 100
  ) / 100;

  const statusBadge = (s) => {
    if (s === 'confirmed') return 'badge-success';
    if (s === 'completed') return 'badge-neutral';
    return 'badge-danger';
  };

  if (loading) {
    return (
      <div className="admin-loading">
        <Loader2 size={28} className="loader-spin-icon" style={{ color: 'var(--primary)' }} aria-hidden="true" />
        <p>Loading bookings...</p>
      </div>
    );
  }

  return (
    <div className="booking-history-page">
      <div className="page-header-bar" style={{ marginBottom: 0 }}>
        <div>
          <button type="button" onClick={() => navigate('/admin')} className="pf-back">
            <ArrowLeft size={14} aria-hidden="true" />
            <span>Back to Dashboard</span>
          </button>
          <h1 className="page-header-title">Booking History</h1>
          <p className="page-header-subtitle">
            {parkingArea?.name || 'Parking Area'} — Reservation and payment ledger.
          </p>
        </div>
      </div>

      {error && (
        <div className="alert alert-error" role="alert" style={{ marginBottom: 0 }}>
          <AlertCircle size={16} aria-hidden="true" style={{ flexShrink: 0, marginTop: '2px' }} />
          <span>{error}</span>
        </div>
      )}

      {/* Summary */}
      <div className="bh-summary fade-in">
        <div className="bh-summary-item">
          <span className="bh-summary-label">Confirmed</span>
          <span className="bh-summary-value">{bookings.filter((b) => b.status === 'confirmed').length}</span>
        </div>
        <div className="bh-summary-item">
          <span className="bh-summary-label">Completed</span>
          <span className="bh-summary-value">{bookings.filter((b) => b.status === 'completed').length}</span>
        </div>
        <div className="bh-summary-item">
          <span className="bh-summary-label">Cancelled</span>
          <span className="bh-summary-value">{bookings.filter((b) => b.status === 'cancelled').length}</span>
        </div>
        <div className="bh-summary-item">
          <span className="bh-summary-label">Net revenue</span>
          <span className="bh-summary-value">₹{netRevenue}</span>
        </div>
      </div>

      {/* Filter bar */}
      <div className="bh-filters fade-in">
        {['all', 'confirmed', 'completed', 'cancelled'].map((f) => (
          <button
            type="button"
            key={f}
            className={`btn btn-sm ${filter === f ? 'btn-primary' : 'btn-outline'}`}
            onClick={() => setFilter(f)}
          >
            {f === 'all' ? `All (${bookings.length})` : f.charAt(0).toUpperCase() + f.slice(1)}
          </button>
        ))}
      </div>

      {filteredBookings.length === 0 ? (
        <div className="empty-state fade-in">
          <div className="empty-icon">
            <Inbox size={22} />
          </div>
          <h3>No Bookings Found</h3>
          <p>No bookings match the selected filter.</p>
        </div>
      ) : (
        <div className="bh-table-wrapper fade-in">
          <div className="table-scroll">
            <table className="data-table" id="bookings-table">
              <thead>
                <tr>
                  <th>User</th>
                  <th>Slot</th>
                  <th>Booking Date</th>
                  <th>Amount</th>
                  <th>Refund</th>
                  <th>Payment ID</th>
                  <th>Status</th>
                  <th>Booked On</th>
                </tr>
              </thead>
              <tbody>
                {filteredBookings.map((booking) => {
                  const timeWindow = formatBookingTimeRange(booking);
                  return (
                    <tr
                      key={booking._id}
                      className={booking.status === 'cancelled' ? 'bh-row-cancelled' : undefined}
                    >
                      <td>
                        <div className="bh-user-cell">
                          <span className="bh-user-name">{booking.userId?.name || 'N/A'}</span>
                          <span className="bh-user-email">{booking.userId?.email || ''}</span>
                        </div>
                      </td>
                      <td><span className="badge badge-info">{booking.slotId?.slotNumber || 'N/A'}</span></td>
                      <td>
                        <div>{formatDate(booking.bookingDate)}</div>
                        {timeWindow && booking.hours && (
                          <div className="bh-user-email">
                            {timeWindow} · {booking.hours} hr
                          </div>
                        )}
                      </td>
                      <td className="bh-amount">₹{booking.amount}</td>
                      <td>{booking.refundAmount > 0 ? `₹{booking.refundAmount}` : '—'}</td>
                      <td className="bh-payment-id">{booking.paymentId || '—'}</td>
                      <td>
                        <div className="bh-status-cell">
                          <span className={`badge ${statusBadge(booking.status)}`}>{booking.status}</span>
                          {booking.status === 'cancelled' && booking.cancelledAt && (
                            <span className="bh-cancelled-date">{formatDate(booking.cancelledAt)}</span>
                          )}
                        </div>
                      </td>
                      <td>{formatDate(booking.createdAt)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

export default BookingHistory;
