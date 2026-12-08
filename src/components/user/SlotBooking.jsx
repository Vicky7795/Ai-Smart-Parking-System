import { useState } from 'react';
import axios from 'axios';
import {
  Building2,
  MapPin,
  SquareParking,
  IndianRupee,
  Calendar,
  Clock,
  Minus,
  Plus,
  CreditCard,
  Lock,
  CheckCircle2,
  Ticket as TicketIcon,
  X,
  AlertCircle
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import {
  todayIST,
  nowTimeIST,
  isPastIST,
  nextFullHourIST,
  toISTInstant,
  formatDate,
  formatTimeRange,
  formatBookingTimeRange
} from '../../utils/time';
import Ticket from './Ticket';
import './User.css';

const DURATION_CHIPS = [1, 2, 3, 4, 6, 8];

const SlotBooking = ({ slot, parkingArea, onClose, onComplete, inline = false }) => {
  const { user } = useAuth();
  const [bookingDate, setBookingDate] = useState(() =>
    Number(nowTimeIST().slice(0, 2)) >= 23 ? '' : todayIST()
  );
  const [startTime, setStartTime] = useState(() => nextFullHourIST());
  const [hours, setHours] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [booking, setBooking] = useState(null);
  const [showTicket, setShowTicket] = useState(false);
  const [step, setStep] = useState('date'); // 'date' | 'payment' | 'success'

  const today = todayIST();
  const currentTime = nowTimeIST();
  const isToday = bookingDate === today;
  const isPastTime = Boolean(bookingDate && startTime && isPastIST(bookingDate, startTime));

  const total = Math.round(parkingArea.pricePerHour * hours * 100) / 100;
  let timeWindowLabel = '';
  if (startTime && /^([01]\d|2[0-3]):[0-5]\d$/.test(startTime)) {
    const previewStart = toISTInstant(bookingDate || today, startTime);
    const previewEnd = new Date(previewStart.getTime() + hours * 3600000);
    timeWindowLabel = formatTimeRange(previewStart, previewEnd);
  }

  const handlePayment = async () => {
    if (!bookingDate) {
      setError('Please select a booking date');
      return;
    }
    if (!startTime || !/^([01]\d|2[0-3]):[0-5]\d$/.test(startTime)) {
      setError('Please select a valid start time');
      return;
    }
    if (isPastTime) {
      setError('Start time cannot be in the past');
      return;
    }

    setLoading(true);
    setError('');

    try {
      // Create Razorpay order (server computes amount from parkingAreaId * hours)
      const orderRes = await axios.post('/api/payment/create-order', {
        parkingAreaId: parkingArea._id,
        hours,
        receipt: `rcpt_${Date.now()}_${slot._id.substring(18)}`
      });

      const order = orderRes.data;

      // Get Razorpay key
      const keyRes = await axios.get('/api/payment/key');

      // Initialize Razorpay checkout
      const options = {
        key: keyRes.data.key,
        amount: order.amount,
        currency: order.currency,
        name: 'SmartPark',
        description: `Slot ${slot.slotNumber} · ${hours} hr at ${parkingArea.name}`,
        order_id: order.id,
        handler: async function (response) {
          try {
            // Verify payment
            const verifyRes = await axios.post('/api/payment/verify', {
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature
            });

            if (verifyRes.data.success) {
              // Create booking (server computes amount from parkingAreaId * hours)
              const bookingRes = await axios.post('/api/booking', {
                parkingAreaId: parkingArea._id,
                slotId: slot._id,
                bookingDate,
                startTime,
                hours,
                paymentId: response.razorpay_payment_id,
                orderId: response.razorpay_order_id
              });

              setBooking(bookingRes.data);
              setStep('success');
            }
          } catch (err) {
            setError(err.response?.data?.message || 'Payment verification failed. Please contact support.');
            setLoading(false);
          }
        },
        prefill: {
          name: user?.name,
          email: user?.email,
          contact: user?.phone
        },
        theme: {
          color: '#6C5CE7'
        },
        modal: {
          ondismiss: function () {
            setLoading(false);
          }
        }
      };

      const rzp = new window.Razorpay(options);
      rzp.on('payment.failed', function (response) {
        setError('Payment failed: ' + response.error.description);
        setLoading(false);
      });
      rzp.open();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to initiate payment');
      setLoading(false);
    }
  };

  if (showTicket && booking) {
    return (
      <Ticket
        booking={booking}
        parkingArea={parkingArea}
        slot={slot}
        onClose={() => {
          setShowTicket(false);
          onComplete();
        }}
      />
    );
  }

  const confirmedHours = booking?.hours || hours;
  const confirmedTimeWindow = formatBookingTimeRange(
    {
      startAt: booking?.startAt,
      endAt: booking?.endAt,
      startTime: booking?.startTime || startTime,
      hours: confirmedHours
    },
    bookingDate
  );

  const content = step === 'success' ? (
    <div className="booking-success fade-in">
      <div className="success-icon" aria-hidden="true">
        <CheckCircle2 size={26} />
      </div>
      <h2>Booking Confirmed</h2>
      <p>Your parking slot has been reserved successfully.</p>

      <div className="booking-summary glass-card">
        <div className="summary-row">
          <span>Parking Area</span>
          <strong>{parkingArea.name}</strong>
        </div>
        <div className="summary-row">
          <span>Slot Number</span>
          <strong>{slot.slotNumber}</strong>
        </div>
        <div className="summary-row">
          <span>Booking Date</span>
          <strong>{formatDate(booking?.bookingDate || toISTInstant(bookingDate))}</strong>
        </div>
        {confirmedTimeWindow && (
          <div className="summary-row">
            <span>Time</span>
            <strong>{confirmedTimeWindow}</strong>
          </div>
        )}
        <div className="summary-row">
          <span>Duration</span>
          <strong>{confirmedHours} hr</strong>
        </div>
        <div className="summary-row">
          <span>Amount Paid</span>
          <strong className="amount-green">₹{booking?.amount ?? total}</strong>
        </div>
      </div>

      <div className="success-actions">
        <button type="button" onClick={() => setShowTicket(true)} className="btn btn-primary btn-lg">
          <TicketIcon size={16} aria-hidden="true" />
          <span>View Ticket</span>
        </button>
        <button type="button" onClick={onComplete} className="btn btn-outline">
          Done
        </button>
      </div>
    </div>
  ) : (
    <>
      {!inline && (
        <div className="modal-header">
          <h2>
            <SquareParking size={18} aria-hidden="true" />
            <span>Book Slot {slot.slotNumber}</span>
          </h2>
          <button type="button" onClick={onClose} className="modal-close" aria-label="Close booking dialog">
            <X size={16} />
          </button>
        </div>
      )}

      {error && (
        <div className="alert alert-error" role="alert">
          <AlertCircle size={16} aria-hidden="true" style={{ flexShrink: 0, marginTop: '2px' }} />
          <span>{error}</span>
        </div>
      )}

      <div className="booking-details">
        <div className="bd-card">
          <div className="bd-row">
            <span className="bd-label">
              <Building2 size={14} aria-hidden="true" />
              <span>Parking Area</span>
            </span>
            <span className="bd-value">{parkingArea.name}</span>
          </div>
          <div className="bd-row">
            <span className="bd-label">
              <MapPin size={14} aria-hidden="true" />
              <span>Location</span>
            </span>
            <span className="bd-value">{parkingArea.location?.address}</span>
          </div>
          <div className="bd-row">
            <span className="bd-label">
              <SquareParking size={14} aria-hidden="true" />
              <span>Slot Number</span>
            </span>
            <span className="bd-value highlight">{slot.slotNumber}</span>
          </div>
          <div className="bd-row">
            <span className="bd-label">
              <IndianRupee size={14} aria-hidden="true" />
              <span>Hourly Rate</span>
            </span>
            <span className="bd-value price">₹{parkingArea.pricePerHour} / hour</span>
          </div>
        </div>

        <div className="form-group" style={{ marginBottom: 0 }}>
          <label className="form-label" htmlFor="booking-date">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
              <Calendar size={13} aria-hidden="true" />
              <span>Select Booking Date</span>
            </span>
          </label>
          <input
            type="date"
            className="form-input"
            id="booking-date"
            value={bookingDate}
            onChange={(e) => setBookingDate(e.target.value)}
            min={today}
            required
          />
        </div>

        <div className="form-group" style={{ marginBottom: 0 }}>
          <label className="form-label" htmlFor="booking-start-time">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
              <Clock size={13} aria-hidden="true" />
              <span>Start time (IST)</span>
            </span>
          </label>
          <input
            type="time"
            className="form-input"
            id="booking-start-time"
            value={startTime}
            min={isToday ? currentTime : undefined}
            onChange={(e) => setStartTime(e.target.value)}
            required
          />
          {isPastTime && (
            <p className="field-inline-error" role="alert">
              Start time must not be in the past (IST).
            </p>
          )}
        </div>

        <div className="form-group" style={{ marginBottom: 0 }}>
          <span className="form-label">Duration</span>
          <div className="duration-stepper">
            <button
              type="button"
              className="stepper-btn"
              onClick={() => setHours((h) => Math.max(1, h - 1))}
              disabled={hours <= 1}
              aria-label="Decrease duration"
            >
              <Minus size={15} />
            </button>
            <span className="stepper-value" id="booking-hours-value">
              {hours} {hours === 1 ? 'hour' : 'hours'}
            </span>
            <button
              type="button"
              className="stepper-btn"
              onClick={() => setHours((h) => Math.min(12, h + 1))}
              disabled={hours >= 12}
              aria-label="Increase duration"
            >
              <Plus size={15} />
            </button>
          </div>

          <div className="duration-chips" role="group" aria-label="Quick duration choices">
            {DURATION_CHIPS.map((chip) => (
              <button
                type="button"
                key={chip}
                className={`duration-chip ${hours === chip ? 'active' : ''}`}
                onClick={() => setHours(chip)}
              >
                {chip} hr
              </button>
            ))}
          </div>
        </div>

        <div className="price-breakdown-card" aria-live="polite">
          <div className="price-breakdown-formula">
            <span>₹{parkingArea.pricePerHour} × {hours} hr</span>
            <span>₹{total}</span>
          </div>
          {timeWindowLabel && (
            <div className="price-breakdown-time">
              Time: {timeWindowLabel}
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={handlePayment}
          className="btn btn-primary btn-lg booking-pay-btn"
          id="pay-now-btn"
          disabled={loading || !bookingDate || !startTime || isPastTime}
        >
          {loading ? (
            <span className="btn-loading">
              <span className="btn-spinner" aria-hidden="true"></span>
              Processing...
            </span>
          ) : (
            <>
              <CreditCard size={16} aria-hidden="true" />
              <span>Pay ₹{total} &amp; Book</span>
            </>
          )}
        </button>

        {inline && (
          <button type="button" onClick={onClose} className="btn btn-outline btn-sm">
            Clear selection
          </button>
        )}

        <p className="payment-note">
          <Lock size={12} aria-hidden="true" />
          <span>Secured by Razorpay online checkout</span>
        </p>
      </div>
    </>
  );

  if (inline) {
    return content;
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content booking-modal" onClick={(e) => e.stopPropagation()}>
        {content}
      </div>
    </div>
  );
};

export default SlotBooking;
