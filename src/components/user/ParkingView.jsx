import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { ArrowLeft, MapPin, Navigation, Loader2, SquareParking, AlertCircle } from 'lucide-react';
import SlotBooking from './SlotBooking';
import './User.css';

const ParkingView = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [parkingArea, setParkingArea] = useState(null);
  const [slots, setSlots] = useState([]);
  const [selectedSlot, setSelectedSlot] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [cctvError, setCctvError] = useState(false);

  const fetchParkingArea = useCallback(async () => {
    try {
      const res = await axios.get(`/api/parking/${id}?t=${Date.now()}`);
      setParkingArea(res.data);
      const sorted = (res.data.slots || []).sort((a, b) => {
        const nA = parseInt(a.slotNumber.replace(/\D/g, '')) || 0;
        const nB = parseInt(b.slotNumber.replace(/\D/g, '')) || 0;
        return nA - nB;
      });
      setSlots(sorted);
      setError('');
    } catch (err) {
      console.error('Failed to fetch parking area:', err);
      setError(err.response?.data?.message || 'Failed to load parking area details.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    const initialTimer = setTimeout(() => {
      fetchParkingArea();
    }, 0);
    const interval = setInterval(fetchParkingArea, 2000);
    return () => {
      clearTimeout(initialTimer);
      clearInterval(interval);
    };
  }, [fetchParkingArea]);

  const handleSlotClick = (slot) => {
    if (slot.status === 'empty') {
      setSelectedSlot(slot);
    }
  };

  const openNavigation = () => {
    if (parkingArea?.location) {
      const { lat, lng } = parkingArea.location;
      window.open(`https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`, '_blank');
    }
  };

  if (loading && !parkingArea) {
    return (
      <div className="user-loading">
        <Loader2 size={28} className="loader-spin-icon" style={{ color: 'var(--primary)' }} aria-hidden="true" />
        <p>Loading parking view...</p>
      </div>
    );
  }

  if (!parkingArea) {
    return (
      <div className="empty-state">
        <div className="empty-icon">
          <AlertCircle size={22} />
        </div>
        <h3>Parking Area Not Found</h3>
        <p>{error || 'The requested parking area could not be loaded.'}</p>
        <button type="button" className="btn btn-primary" onClick={() => navigate('/dashboard')}>
          Back to Find Parking
        </button>
      </div>
    );
  }

  const available = slots.filter((s) => s.status === 'empty').length;
  const occupied = slots.filter((s) => s.status === 'occupied').length;

  return (
    <div className="parking-view">
      {/* Header */}
      <div className="pv-topbar-row">
        <div>
          <button type="button" className="pv-back" onClick={() => navigate('/dashboard')}>
            <ArrowLeft size={14} aria-hidden="true" />
            <span>Back to Parking Areas</span>
          </button>
          <h1 className="pv-title">{parkingArea.name}</h1>
          <p className="pv-location">
            <MapPin size={15} aria-hidden="true" />
            <span>{parkingArea.location?.address || 'Location not specified'}</span>
          </p>
        </div>

        <button type="button" className="btn btn-secondary" onClick={openNavigation}>
          <Navigation size={15} aria-hidden="true" />
          <span>Navigate to Parking</span>
        </button>
      </div>

      {/* Quick Stats */}
      <div className="stats-grid">
        <div className="stat-card">
          <span className="stat-label">Hourly Rate</span>
          <span className="stat-value">₹{parkingArea.pricePerHour} / hour</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Available</span>
          <span className="stat-value" style={{ color: 'var(--slot-empty)' }}>{available}</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Occupied</span>
          <span className="stat-value" style={{ color: 'var(--slot-occupied)' }}>{occupied}</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Total Slots</span>
          <span className="stat-value">{slots.length}</span>
        </div>
      </div>

      {error && (
        <div className="alert alert-error" role="alert">
          <AlertCircle size={16} aria-hidden="true" style={{ flexShrink: 0, marginTop: '2px' }} />
          <span>{error}</span>
        </div>
      )}

      {/* Two-column layout: Left Slot/CCTV View, Right Sticky Booking Summary */}
      <div className="pv-layout">
        {/* Left: Slots & CCTV */}
        <div className="card pv-slots-card">
          <div className="pv-card-header">
            <h2 className="pv-card-title">Parking Slot Map</h2>
            <span className="pv-live-pill">
              <span className="pv-live-dot" aria-hidden="true"></span>
              Live Status
            </span>
          </div>

          <div className="slot-legend">
            <div className="legend-item">
              <span className="legend-dot empty"></span>
              <span>Available</span>
            </div>
            <div className="legend-item">
              <span className="legend-dot selected"></span>
              <span>Selected</span>
            </div>
            <div className="legend-item">
              <span className="legend-dot occupied"></span>
              <span>Occupied</span>
            </div>
            <div className="legend-item">
              <span className="legend-dot reserved"></span>
              <span>Reserved</span>
            </div>
          </div>

          {parkingArea.cctvUrl && !cctvError && (
            <div className="pv-cctv-preview">
              <img
                src={parkingArea.cctvUrl}
                alt={`${parkingArea.name} CCTV view`}
                onError={() => setCctvError(true)}
              />
            </div>
          )}

          {slots.length === 0 ? (
            <div className="empty-state" style={{ boxShadow: 'none', border: 'none', padding: '32px 16px' }}>
              <div className="empty-icon">
                <SquareParking size={22} />
              </div>
              <h3>No Slots Configured</h3>
              <p>This parking area does not have any slots configured yet.</p>
            </div>
          ) : (
            <div className="slot-grid">
              {slots.map((slot) => {
                const isSelected = selectedSlot?._id === slot._id;
                let cls = slot.status;
                if (isSelected) cls = 'selected';
                return (
                  <button
                    type="button"
                    key={slot._id}
                    className={`slot-cell ${cls}`}
                    onClick={() => handleSlotClick(slot)}
                    disabled={slot.status !== 'empty' && !isSelected}
                    title={`Slot ${slot.slotNumber} — ${slot.status}`}
                    aria-label={`Slot ${slot.slotNumber}, status ${slot.status}`}
                    aria-pressed={isSelected}
                  >
                    {slot.slotNumber}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Right: Sticky Booking Summary */}
        <aside className="card pv-summary-card" aria-label="Booking summary">
          <h2 className="pv-summary-title">Booking Summary</h2>

          {selectedSlot ? (
            <SlotBooking
              key={selectedSlot._id}
              inline
              slot={selectedSlot}
              parkingArea={parkingArea}
              onClose={() => setSelectedSlot(null)}
              onComplete={() => {
                setSelectedSlot(null);
                fetchParkingArea();
              }}
            />
          ) : (
            <>
              <div className="pv-summary-list">
                <div className="pv-summary-row">
                  <span className="pv-summary-label">Parking Area</span>
                  <span className="pv-summary-value">{parkingArea.name}</span>
                </div>
                <div className="pv-summary-row">
                  <span className="pv-summary-label">Selected Slot</span>
                  <span className="pv-summary-value" style={{ color: 'var(--text-muted)' }}>
                    None selected
                  </span>
                </div>
                <div className="pv-summary-row">
                  <span className="pv-summary-label">Rate</span>
                  <span className="pv-summary-value">₹{parkingArea.pricePerHour} / hour</span>
                </div>
              </div>

              <div className="pv-summary-total">
                <span className="pv-summary-label">Total</span>
                <span className="pv-total-price">₹{parkingArea.pricePerHour}</span>
              </div>

              <button type="button" className="btn btn-primary btn-lg" disabled>
                Select an available slot
              </button>
            </>
          )}
        </aside>
      </div>
    </div>
  );
};

export default ParkingView;
