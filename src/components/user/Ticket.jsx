import { useRef } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  Building2,
  MapPin,
  SquareParking,
  Calendar,
  Clock,
  Timer,
  User,
  Mail,
  IndianRupee,
  CreditCard,
  Printer,
  Ticket as TicketIcon,
  X
} from 'lucide-react';
import { formatDate, formatBookingTimeRange } from '../../utils/time';
import './User.css';

const Ticket = ({ booking, parkingArea, slot, onClose }) => {
  const ticketRef = useRef(null);

  const timeRange = formatBookingTimeRange(booking);
  const hasHourlyInfo = Boolean(timeRange && booking.hours);
  const isCancelled = booking.status === 'cancelled';

  const qrData = JSON.stringify({
    bookingId: booking._id,
    slot: slot?.slotNumber || booking.slotId?.slotNumber,
    parking: parkingArea?.name || booking.parkingAreaId?.name,
    date: booking.bookingDate,
    startAt: booking.startAt,
    endAt: booking.endAt,
    startTime: booking.startTime,
    hours: booking.hours,
    user: booking.userId?.name,
    paymentId: booking.paymentId
  });

  const handlePrint = () => {
    const printContent = ticketRef.current;
    const printWindow = window.open('', '', 'width=460,height=680');
    printWindow.document.write(`
      <html>
        <head>
          <title>SmartPark Ticket</title>
          <style>
            body { font-family: 'Inter', sans-serif; padding: 24px; background: white; color: #0f172a; }
            .ticket-card-wrap { position: relative; max-width: 400px; margin: 0 auto; }
            .ticket-card { border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden; }
            .ticket-header { background: #0b1437; color: white; padding: 16px 20px; display: flex; justify-content: space-between; align-items: center; }
            .ticket-brand { margin: 0; font-size: 16px; }
            .ticket-tagline { margin: 2px 0 0; font-size: 12px; opacity: 0.8; }
            .ticket-body-grid { padding: 16px 20px; }
            .detail-row { display: flex; justify-content: space-between; padding: 8px 0; border-bottom: 1px solid #f1f5f9; font-size: 13px; }
            .detail-label { color: #64748b; }
            .detail-value { font-weight: 600; }
            .ticket-qr { text-align: center; margin: 16px 0; }
            .ticket-footer { padding: 12px 20px; background: #f8fafc; font-family: monospace; font-size: 11px; color: #64748b; }
            .ticket-cancelled-stamp { position: absolute; top: 50%; left: 50%; transform: translate(-50%, -50%) rotate(-16deg); padding: 8px 20px; border: 4px solid #dc2626; color: #dc2626; font-size: 24px; font-weight: 800; letter-spacing: 2px; background: rgba(254,242,242,0.92); }
          </style>
        </head>
        <body>
          ${printContent.innerHTML}
        </body>
      </html>
    `);
    printWindow.document.close();
    printWindow.print();
  };

  const statusBadgeCls =
    booking.status === 'confirmed'
      ? 'badge-success'
      : booking.status === 'completed'
      ? 'badge-neutral'
      : 'badge-danger';

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content ticket-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header no-print">
          <h2>
            <TicketIcon size={18} aria-hidden="true" />
            <span>Booking Ticket</span>
          </h2>
          <button type="button" onClick={onClose} className="modal-close" aria-label="Close ticket modal">
            <X size={16} />
          </button>
        </div>

        <div className="ticket-card-wrap" ref={ticketRef}>
          {isCancelled && (
            <div className="ticket-cancelled-stamp" aria-label="Ticket cancelled">
              CANCELLED
            </div>
          )}

          <div className="ticket-card" id="booking-ticket">
            <div className="ticket-header">
              <div className="ticket-brand-wrap">
                <span className="ticket-logo">SP</span>
                <div>
                  <h1 className="ticket-brand">SmartPark</h1>
                  <p className="ticket-tagline">Parking Confirmation</p>
                </div>
              </div>
              <span className={`badge ${statusBadgeCls}`}>{booking.status}</span>
            </div>

            <div className="ticket-divider">
              <div className="divider-circle left"></div>
              <div className="divider-line"></div>
              <div className="divider-circle right"></div>
            </div>

            <div className="ticket-body-grid">
              <div className="ticket-details">
                <div className="detail-row">
                  <span className="detail-label">
                    <Building2 size={13} aria-hidden="true" />
                    <span>Parking Area</span>
                  </span>
                  <span className="detail-value">{parkingArea?.name || booking.parkingAreaId?.name}</span>
                </div>
                <div className="detail-row">
                  <span className="detail-label">
                    <MapPin size={13} aria-hidden="true" />
                    <span>Location</span>
                  </span>
                  <span className="detail-value">{parkingArea?.location?.address || booking.parkingAreaId?.location?.address}</span>
                </div>
                <div className="detail-row">
                  <span className="detail-label">
                    <SquareParking size={13} aria-hidden="true" />
                    <span>Slot Number</span>
                  </span>
                  <span className="detail-value slot-highlight">{slot?.slotNumber || booking.slotId?.slotNumber}</span>
                </div>
                <div className="detail-row">
                  <span className="detail-label">
                    <Calendar size={13} aria-hidden="true" />
                    <span>Booking Date</span>
                  </span>
                  <span className="detail-value">{formatDate(booking.bookingDate)}</span>
                </div>
                {hasHourlyInfo && (
                  <>
                    <div className="detail-row">
                      <span className="detail-label">
                        <Clock size={13} aria-hidden="true" />
                        <span>Time</span>
                      </span>
                      <span className="detail-value">{timeRange}</span>
                    </div>
                    <div className="detail-row">
                      <span className="detail-label">
                        <Timer size={13} aria-hidden="true" />
                        <span>Duration</span>
                      </span>
                      <span className="detail-value">{booking.hours} hr</span>
                    </div>
                  </>
                )}
                <div className="detail-row">
                  <span className="detail-label">
                    <User size={13} aria-hidden="true" />
                    <span>Booked By</span>
                  </span>
                  <span className="detail-value">{booking.userId?.name || 'Member'}</span>
                </div>
                <div className="detail-row">
                  <span className="detail-label">
                    <Mail size={13} aria-hidden="true" />
                    <span>Email</span>
                  </span>
                  <span className="detail-value">{booking.userId?.email || '—'}</span>
                </div>
                <div className="detail-row">
                  <span className="detail-label">
                    <IndianRupee size={13} aria-hidden="true" />
                    <span>Amount Paid</span>
                  </span>
                  <span className="detail-value amount-green">₹{booking.amount}</span>
                </div>
                <div className="detail-row">
                  <span className="detail-label">
                    <CreditCard size={13} aria-hidden="true" />
                    <span>Payment ID</span>
                  </span>
                  <span className="detail-value payment-mono">{booking.paymentId || 'N/A'}</span>
                </div>
              </div>

              {!isCancelled && (
                <div className="ticket-qr">
                  <QRCodeSVG
                    value={qrData}
                    size={160}
                    bgColor="transparent"
                    fgColor="#6C5CE7"
                    level="M"
                    includeMargin={false}
                  />
                  <p className="qr-label">Scan at parking entrance</p>
                </div>
              )}
            </div>

            <div className="ticket-footer">
              <span className="ticket-id">ID: {booking._id}</span>
              <span className="ticket-timestamp">Booked: {formatDate(booking.createdAt)}</span>
            </div>
          </div>
        </div>

        <div className="ticket-actions no-print">
          <button type="button" onClick={handlePrint} className="btn btn-primary" id="print-ticket-btn">
            <Printer size={16} aria-hidden="true" />
            <span>Print Ticket</span>
          </button>
          <button type="button" onClick={onClose} className="btn btn-outline">
            Close
          </button>
        </div>
      </div>
    </div>
  );
};

export default Ticket;
