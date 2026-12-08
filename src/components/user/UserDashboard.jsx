import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { Search, MapPin, ParkingSquare, CheckCircle2, Layers, AlertCircle } from 'lucide-react';
import ParkingCard from './ParkingCard';
import './User.css';

const UserDashboard = () => {
  const [parkingAreas, setParkingAreas] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    let active = true;
    axios.get('/api/parking')
      .then((res) => {
        if (!active) return;
        setParkingAreas(res.data);
        setError('');
      })
      .catch((err) => {
        if (!active) return;
        console.error('Failed to fetch parking areas:', err);
        setError(err.response?.data?.message || 'Failed to load parking areas. Please try again.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  const filteredAreas = parkingAreas.filter((area) =>
    area.name.toLowerCase().includes(search.toLowerCase()) ||
    area.location?.address?.toLowerCase().includes(search.toLowerCase())
  );

  const totalSlots = parkingAreas.reduce((a, p) => a + (p.totalSlots || 0), 0);
  const availableSlots = parkingAreas.reduce((a, p) => a + (p.availableSlots || 0), 0);

  return (
    <div className="user-dashboard">
      {/* Page Header */}
      <div className="page-header-bar">
        <div>
          <h1 className="page-header-title">Find Parking</h1>
          <p className="page-header-subtitle">
            Browse nearby parking areas, check real-time slot availability, and book online.
          </p>
        </div>
      </div>

      {/* Stats */}
      <div className="stats-grid fade-in">
        <div className="stat-card">
          <div className="stat-card-top">
            <span className="stat-label">Parking Areas</span>
            <span className="stat-icon" aria-hidden="true">
              <ParkingSquare size={18} />
            </span>
          </div>
          <div className="stat-value">{loading ? '—' : parkingAreas.length}</div>
        </div>
        <div className="stat-card">
          <div className="stat-card-top">
            <span className="stat-label">Available Slots</span>
            <span className="stat-icon" aria-hidden="true" style={{ background: 'var(--success-soft)', color: 'var(--success)' }}>
              <CheckCircle2 size={18} />
            </span>
          </div>
          <div className="stat-value">{loading ? '—' : availableSlots}</div>
        </div>
        <div className="stat-card">
          <div className="stat-card-top">
            <span className="stat-label">Total Capacity</span>
            <span className="stat-icon" aria-hidden="true">
              <Layers size={18} />
            </span>
          </div>
          <div className="stat-value">{loading ? '—' : totalSlots}</div>
        </div>
      </div>

      {/* Search Row */}
      <div className="user-toolbar">
        <div className="search-input-wrap">
          <Search size={16} className="search-input-icon" aria-hidden="true" />
          <input
            type="text"
            className="form-input search-input-field"
            id="search-parking"
            placeholder="Search by parking name or address..."
            aria-label="Search parking areas by name or location"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        {!loading && (
          <span className="result-count">
            {filteredAreas.length} {filteredAreas.length === 1 ? 'area' : 'areas'} found
          </span>
        )}
      </div>

      {error && (
        <div className="alert alert-error" role="alert">
          <AlertCircle size={16} aria-hidden="true" style={{ flexShrink: 0, marginTop: '2px' }} />
          <span>{error}</span>
        </div>
      )}

      {/* Grid / Skeleton / Empty */}
      {loading ? (
        <div className="user-grid" aria-label="Loading parking areas">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div key={n} className="skeleton-card">
              <div className="skeleton skeleton-card-img" />
              <div className="skeleton-card-body">
                <div className="skeleton" style={{ height: '20px', width: '65%' }} />
                <div className="skeleton" style={{ height: '14px', width: '85%' }} />
                <div className="skeleton" style={{ height: '8px', width: '100%' }} />
                <div className="skeleton" style={{ height: '32px', width: '100%' }} />
              </div>
            </div>
          ))}
        </div>
      ) : filteredAreas.length === 0 ? (
        <div className="empty-state fade-in">
          <div className="empty-icon">
            <MapPin size={22} />
          </div>
          <h3>No Parking Areas Found</h3>
          <p>
            {search
              ? `No parking areas matched "${search}". Try a different search term.`
              : 'No parking areas are available at the moment.'}
          </p>
        </div>
      ) : (
        <div className="user-grid">
          {filteredAreas.map((area, index) => (
            <ParkingCard
              key={area._id}
              area={area}
              onClick={() => navigate(`/parking/${area._id}`)}
              delay={index * 0.03}
            />
          ))}
        </div>
      )}
    </div>
  );
};

export default UserDashboard;
