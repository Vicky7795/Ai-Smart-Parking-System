import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import {
  Ticket as TicketIcon,
  Navigation,
  Calendar,
  Clock,
  MapPin,
  ArrowRight,
  AlertCircle,
  CheckCircle2,
  XCircle,
  X,
  Loader2
} from 'lucide-react';
import { formatDate, formatBookingTimeRange, todayIST } from '../../utils/time';
import Ticket from './Ticket';
import './User.css';

const canCancelBooking = (booking) => {
  if (booking.status !== 'confirmed') return false;
  if (booking.startAt) {
    return Date.now() < new Date(booking.startAt).getTime();
  }
  if (!booking.bookingDate) return false;
  return todayIST(new Date(booking.bookingDate)) >= todayIST();
};

const MyBookings = () => {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [successBanner, setSuccessBanner] = useState('');
  const [selectedBooking, setSelectedBooking] = useState(null);
  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState('');
  const navigate = useNavigate();

  const fetchBookings = useCallback(async () => {
    try {
      const res = await axios.get('/api/booking/my');
      setBookings(res.data);
      setError('');
    } catch (err) {
      console.error('Failed to fetch bookings:', err);
      setError(err.response?.data?.message || 'Failed to load your bookings.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchBookings();
    }, 0);
    return () => clearTimeout(timer);
  }, [fetchBookings]);

  const openNavigation = (location) => {
    if (location?.lat && location?.lng) {
      window.open(`https://www.google.com/maps/dir/?api=1&destination=${location.lat},${location.lng}`, '_blank');
    }
  };

  const statusBadge = (s) => {
    if (s === 'confirmed') return 'badge-success';
    if (s === 'completed') return 'badge-neutral';
    return 'badge-danger';
  };

  const openCancelModal = (booking) => {
    setCancelError('');
    setCancelTarget(booking);
  };

  const handleConfirmCancel = async () => {
    if (!cancelTarget || cancelling) return;
    setCancelling(true);
    setCancelError('');
    try {
      const res = await axios.put(`/api/booking/${cancelTarget._id}/cancel`);
      const refunded = res.data?.refundAmount ?? Math.round(cancelTarget.amount * 0.5 * 100) / 100;
      setCancelTarget(null);
      await fetchBookings();
      setSuccessBanner(
        `Booking cancelled. ₹${refunded} refund has been initiated to your original payment method; it can take a few working days to appear.`
      );
    } catch (err) {
      setCancelError(err.response?.data?.message || 'Failed to cancel booking. Please try again.');
    } finally {
      setCancelling(false);
    }
  };

  if (loading) {
    return (
      <div className="user-loading">
        <Loader2 size={28} className="loader-spin-icon" style={{ color: 'var(--primary)' }} aria-hidden="true" />
        <p>Loading your bookings...</p>
      </div>
    );
  }

  const cancelRefund = cancelTarget ? Math.round(cancelTarget.amount * 0.5 * 100) / 100 : 0;
  const cancelKept = cancelTarget ? Math.round((cancelTarget.amount - cancelRefund) * 100) / 100 : 0;
  const cancelTargetTimeWindow = cancelTarget ? formatBookingTimeRange(cancelTarget) : '';

  return (
    <div className="my-bookings">
      <div className="page-header-bar">
        <div>
          <h1 className="page-header-title">My Bookings</h1>
          <p className="page-header-subtitle">View your parking reservations, digital QR tickets, and directions.</p>
        </div>
      </div>

      {successBanner && (
        <div className="alert alert-success" role="status">
          <CheckCircle2 size={16} aria-hidden="true" style={{ flexShrink: 0, marginTop: '2px' }} />
          <span>{successBanner}</span>
        </div>
      )}

      {error && (
        <div className="alert alert-error" role="alert">
          <AlertCircle size={16} aria-hidden="true" style={{ flexShrink: 0, marginTop: '2px' }} />
          <span>{error}</span>
        </div>
      )}

      {bookings.length === 0 ? (
        <div className="empty-state fade-in">
          <div className="empty-icon">
            <TicketIcon size={22} />
          </div>
          <h3>No Bookings Yet</h3>
          <p>Browse available parking areas and reserve your first spot.</p>
          <button type="button" onClick={() => navigate('/dashboard')} className="btn btn-primary">
            <span>Find Parking</span>
            <ArrowRight size={15} aria-hidden="true" />
          </button>
        </div>
      ) : (
        <div className="bookings-list">
          {bookings.map((booking, index) => {
            const timeWindow = formatBookingTimeRange(booking);
            return (
              <div
                key={booking._id}
                className="booking-card fade-in"
                style={{ animationDelay: `${index * 0.03}s` }}
              >
                <div className="booking-info">
                  <div className="booking-location">
                    {booking.parkingAreaId?.name || 'Parking Area'}
                  </div>
                  <div className="booking-slot">
                    Slot {booking.slotId?.slotNumber || 'N/A'}
                    {booking.parkingAreaId?.location?.address ? (
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', marginLeft: '8px' }}>
                        <MapPin size={12} aria-hidden="true" />
                        {booking.parkingAreaId.location.address}
                      </span>
                    ) : null}
                  </div>
                  <div className="booking-meta">
                    <span className="booking-meta-item">
                      <Calendar size={13} aria-hidden="true" />
                      <span>{formatDate(booking.bookingDate)}</span>
                    </span>
                    {timeWindow && booking.hours && (
                      <span className="booking-meta-item">
                        <Clock size={13} aria-hidden="true" />
                        <span>{timeWindow} · {booking.hours} hr</span>
                      </span>
                    )}
                    <span className={`badge ${statusBadge(booking.status)}`}>
                      {booking.status === 'cancelled' ? 'Cancelled' : booking.status}
                    </span>
                  </div>

                  {booking.status === 'cancelled' && (
                    <div className="booking-cancel-meta">
                      {booking.refundStatus === 'processed' && (
                        <span className="booking-refund-text">Refunded: ₹{booking.refundAmount}</span>
                      )}
                      {booking.cancelledAt && (
                        <span>Cancelled on {formatDate(booking.cancelledAt)}</span>
                      )}
                    </div>
                  )}
                </div>

                <div className="booking-right">
                  <div className="booking-amount">₹{booking.amount}</div>
                  <div className="booking-actions">
                    <button
                      type="button"
                      onClick={() => setSelectedBooking(booking)}
                      className="btn btn-primary btn-sm"
                    >
                      <TicketIcon size={14} aria-hidden="true" />
                      <span>View Ticket</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => openNavigation(booking.parkingAreaId?.location)}
                      className="btn btn-secondary btn-sm"
                    >
                      <Navigation size={14} aria-hidden="true" />
                      <span>Navigate</span>
                    </button>
                    {canCancelBooking(booking) && (
                      <button
                        type="button"
                        onClick={() => openCancelModal(booking)}
                        className="btn btn-outline-danger btn-sm"
                      >
                        <XCircle size={14} aria-hidden="true" />
                        <span>Cancel booking</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {selectedBooking && (
        <Ticket
          booking={selectedBooking}
          parkingArea={selectedBooking.parkingAreaId}
          slot={selectedBooking.slotId}
          onClose={() => setSelectedBooking(null)}
        />
      )}

      {cancelTarget && (
        <div
          className="modal-overlay"
          onClick={() => { if (!cancelling) setCancelTarget(null); }}
        >
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Cancel this booking?</h2>
              <button
                type="button"
                className="modal-close"
                onClick={() => setCancelTarget(null)}
                disabled={cancelling}
                aria-label="Close cancellation dialog"
              >
                <X size={16} />
              </button>
            </div>

            {cancelError && (
              <div className="alert alert-error" role="alert">
                <AlertCircle size={16} aria-hidden="true" style={{ flexShrink: 0, marginTop: '2px' }} />
                <span>{cancelError}</span>
              </div>
            )}

            <div className="bd-card" style={{ marginBottom: '16px' }}>
              <div className="bd-row">
                <span className="bd-label">Parking Area</span>
                <span className="bd-value">{cancelTarget.parkingAreaId?.name || 'Parking Area'}</span>
              </div>
              <div className="bd-row">
                <span className="bd-label">Slot</span>
                <span className="bd-value">{cancelTarget.slotId?.slotNumber || 'N/A'}</span>
              </div>
              <div className="bd-row">
                <span className="bd-label">Date</span>
                <span className="bd-value">{formatDate(cancelTarget.bookingDate)}</span>
              </div>
              {cancelTargetTimeWindow && (
                <div className="bd-row">
                  <span className="bd-label">Time</span>
                  <span className="bd-value">{cancelTargetTimeWindow}</span>
                </div>
              )}
            </div>

            <div className="cancel-money-box">
              You paid <strong>₹{cancelTarget.amount}</strong>. You will get{' '}
              <strong>₹{cancelRefund}</strong> back (50%).{' '}
              <strong>₹{cancelKept}</strong> is non-refundable.
            </div>

            <div className="cancel-modal-actions">
              <button
                type="button"
                className="btn btn-outline"
                onClick={() => setCancelTarget(null)}
                disabled={cancelling}
              >
                Keep booking
              </button>
              <button
                type="button"
                className="btn btn-danger"
                onClick={handleConfirmCancel}
                disabled={cancelling}
              >
                {cancelling ? (
                  <span className="btn-loading">
                    <Loader2 size={14} className="loader-spin-icon" aria-hidden="true" />
                    Cancelling...
                  </span>
                ) : (
                  'Yes, cancel booking'
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default MyBookings;
