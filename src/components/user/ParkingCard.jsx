import { useState } from 'react';
import { MapPin, CarFront, ArrowRight } from 'lucide-react';
import './User.css';

const cleanImageUrl = (url) => {
  if (!url) return '';
  try {
    if (url.includes('imgurl=')) {
      const match = url.match(/imgurl=([^&]+)/);
      if (match && match[1]) {
        return decodeURIComponent(match[1]);
      }
    }
    const parsed = new URL(url);
    if (parsed.hostname.includes('google.') && parsed.pathname.includes('/imgres')) {
      const imgurl = parsed.searchParams.get('imgurl');
      if (imgurl) return imgurl;
    }
  } catch {
    // ignore malformed URLs
  }
  return url;
};

const ParkingCard = ({ area, onClick, delay = 0 }) => {
  const total = area.totalSlots || 0;
  const available = area.availableSlots || 0;
  const pct = total > 0 ? Math.round((available / total) * 100) : 0;
  const level = pct > 60 ? 'high' : pct > 20 ? 'medium' : 'low';

  const rawUrl = area.image || area.cctvUrl;
  const imageUrl = cleanImageUrl(rawUrl);
  const [failedUrl, setFailedUrl] = useState(null);
  const hasError = failedUrl === imageUrl;

  const statusBadge =
    total === 0
      ? { cls: 'badge-neutral', label: 'No slots' }
      : available > 0
      ? { cls: 'badge-success', label: 'Available' }
      : { cls: 'badge-danger', label: 'Full' };

  return (
    <div
      className="parking-card fade-in"
      onClick={onClick}
      style={{ animationDelay: `${delay}s` }}
      id={`parking-card-${area._id}`}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onClick();
        }
      }}
    >
      {/* Image */}
      <div className="pc-image">
        {imageUrl && !hasError ? (
          <img
            src={imageUrl}
            alt={area.name}
            onError={() => setFailedUrl(imageUrl)}
          />
        ) : (
          <div className="pc-no-image" aria-hidden="true">
            <CarFront size={40} strokeWidth={1.5} />
          </div>
        )}
        <span className="pc-price-tag">₹{area.pricePerHour} / hour</span>
      </div>

      {/* Body */}
      <div className="pc-body">
        <div className="pc-top-row">
          <h3 className="pc-name">{area.name}</h3>
          <span className={`badge ${statusBadge.cls}`}>{statusBadge.label}</span>
        </div>

        <p className="pc-location">
          <MapPin size={14} aria-hidden="true" />
          <span>{area.location?.address || 'Location not specified'}</span>
        </p>

        {/* Availability bar */}
        <div className="pc-availability">
          <div className="pc-avail-header">
            <span className="pc-avail-label">Availability</span>
            <span className="pc-avail-value">{available} of {total} slots free</span>
          </div>
          <div className="pc-avail-bar">
            <div className={`pc-avail-fill ${level}`} style={{ width: `${pct}%` }} />
          </div>
        </div>

        {/* Slot counts */}
        <div className="pc-slots-row">
          <div className="pc-slot-indicator">
            <span className="indicator-dot" style={{ background: 'var(--slot-empty)' }}></span>
            <span>{available} Free</span>
          </div>
          <div className="pc-slot-indicator">
            <span className="indicator-dot" style={{ background: 'var(--slot-occupied)' }}></span>
            <span>{area.occupiedSlots || 0} Occupied</span>
          </div>
          <div className="pc-slot-indicator">
            <span className="indicator-dot" style={{ background: 'var(--slot-reserved)' }}></span>
            <span>{area.reservedSlots || 0} Reserved</span>
          </div>
        </div>

        <button type="button" className="btn btn-primary btn-sm pc-btn">
          <span>View &amp; Book</span>
          <ArrowRight size={14} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
};

export default ParkingCard;
