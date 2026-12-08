import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import axios from 'axios';
import {
  Plus,
  Building2,
  SquareParking,
  CalendarCheck,
  IndianRupee,
  MapPin,
  SlidersHorizontal,
  Pencil,
  PenTool,
  AlertCircle,
  Loader2
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import './Admin.css';

const AdminDashboard = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [parkingAreas, setParkingAreas] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [stats, setStats] = useState({ totalSlots: 0, totalBookings: 0, totalRevenue: 0, occupiedSlots: 0 });

  useEffect(() => {
    let active = true;
    const loadAreas = async () => {
      try {
        const res = await axios.get('/api/parking/my');
        if (!active) return;
        setParkingAreas(res.data);

        const totalSlots = res.data.reduce((a, p) => a + p.totalSlots, 0);
        const occupiedSlots = res.data.reduce((a, p) => a + (p.occupiedSlots || 0) + (p.reservedSlots || 0), 0);

        let totalBookings = 0;
        let totalRevenue = 0;
        for (const area of res.data) {
          try {
            const br = await axios.get(`/api/booking/parking/${area._id}`);
            totalBookings += br.data.filter((b) => b.status !== 'cancelled').length;
            totalRevenue += br.data.reduce(
              (a, b) => a + ((b.amount || 0) - (b.refundAmount || 0)),
              0
            );
          } catch {
            // ignore per-area booking fetch errors
          }
        }
        totalRevenue = Math.round(totalRevenue * 100) / 100;

        if (!active) return;
        setStats({ totalSlots, totalBookings, totalRevenue, occupiedSlots });
        setError('');
      } catch (err) {
        if (!active) return;
        console.error('Failed to fetch parking areas:', err);
        setError(err.response?.data?.message || 'Failed to load parking areas.');
      } finally {
        if (active) setLoading(false);
      }
    };

    loadAreas();
    return () => { active = false; };
  }, []);

  if (loading) {
    return (
      <div className="admin-loading">
        <Loader2 size={28} className="loader-spin-icon" style={{ color: 'var(--primary)' }} aria-hidden="true" />
        <p>Loading dashboard...</p>
      </div>
    );
  }

  return (
    <div className="admin-dashboard">
      {/* Page Header */}
      <div className="page-header-bar">
        <div>
          <h1 className="page-header-title">Welcome back, {user?.name}</h1>
          <p className="page-header-subtitle">
            Manage your parking areas, slot boundaries, live availability, and bookings.
          </p>
        </div>
        <Link to="/admin/parking/new" className="btn btn-primary" id="add-parking-btn">
          <Plus size={16} aria-hidden="true" />
          <span>Add Parking Area</span>
        </Link>
      </div>

      {error && (
        <div className="alert alert-error" role="alert">
          <AlertCircle size={16} aria-hidden="true" style={{ flexShrink: 0, marginTop: '2px' }} />
          <span>{error}</span>
        </div>
      )}

      {/* Stat Cards */}
      <div className="stats-grid fade-in">
        <div className="stat-card">
          <div className="stat-card-top">
            <span className="stat-label">Parking Areas</span>
            <span className="stat-icon" aria-hidden="true">
              <Building2 size={18} />
            </span>
          </div>
          <div className="stat-value">{parkingAreas.length}</div>
        </div>
        <div className="stat-card">
          <div className="stat-card-top">
            <span className="stat-label">Total Slots</span>
            <span className="stat-icon" aria-hidden="true">
              <SquareParking size={18} />
            </span>
          </div>
          <div className="stat-value">{stats.totalSlots}</div>
        </div>
        <div className="stat-card">
          <div className="stat-card-top">
            <span className="stat-label">Total Bookings</span>
            <span className="stat-icon" aria-hidden="true">
              <CalendarCheck size={18} />
            </span>
          </div>
          <div className="stat-value">{stats.totalBookings}</div>
        </div>
        <div className="stat-card">
          <div className="stat-card-top">
            <span className="stat-label">Total Revenue</span>
            <span className="stat-icon" aria-hidden="true" style={{ background: 'var(--success-soft)', color: 'var(--success)' }}>
              <IndianRupee size={18} />
            </span>
          </div>
          <div className="stat-value">₹{stats.totalRevenue}</div>
        </div>
      </div>

      {/* Section header */}
      <div className="section-header" style={{ marginBottom: 0 }}>
        <h2>Your Parking Areas</h2>
        <span className="result-count">{parkingAreas.length} {parkingAreas.length === 1 ? 'area' : 'areas'}</span>
      </div>

      {parkingAreas.length === 0 ? (
        <div className="empty-state fade-in">
          <div className="empty-icon">
            <Building2 size={22} />
          </div>
          <h3>No Parking Areas</h3>
          <p>Create your first parking area to start managing slots and bookings.</p>
          <Link to="/admin/parking/new" className="btn btn-primary">
            <Plus size={16} aria-hidden="true" />
            <span>Add Parking Area</span>
          </Link>
        </div>
      ) : (
        <div className="parking-grid">
          {parkingAreas.map((area, index) => (
            <div
              key={area._id}
              className="admin-parking-card fade-in"
              style={{ animationDelay: `${index * 0.03}s` }}
            >
              <div className="apc-header">
                <div className="apc-info">
                  <h3>{area.name}</h3>
                  <p className="apc-location">
                    <MapPin size={13} aria-hidden="true" />
                    <span>{area.location?.address || 'No address provided'}</span>
                  </p>
                </div>
                <span className="apc-price">₹{area.pricePerHour}/hr</span>
              </div>

              <div className="apc-stats">
                <div className="apc-stat">
                  <span className="apc-stat-value">{area.totalSlots}</span>
                  <span className="apc-stat-label">Total</span>
                </div>
                <div className="apc-stat">
                  <span className="apc-stat-value available">{area.availableSlots || 0}</span>
                  <span className="apc-stat-label">Available</span>
                </div>
                <div className="apc-stat">
                  <span className="apc-stat-value occupied">{area.occupiedSlots || 0}</span>
                  <span className="apc-stat-label">Occupied</span>
                </div>
                <div className="apc-stat">
                  <span className="apc-stat-value reserved">{area.reservedSlots || 0}</span>
                  <span className="apc-stat-label">Reserved</span>
                </div>
              </div>

              <div className="apc-actions">
                <button
                  type="button"
                  onClick={() => navigate(`/admin/parking/${area._id}/manage`)}
                  className="btn btn-primary btn-sm"
                >
                  <SlidersHorizontal size={14} aria-hidden="true" />
                  <span>Manage Slots</span>
                </button>
                <button
                  type="button"
                  onClick={() => navigate(`/admin/parking/${area._id}/slots`)}
                  className="btn btn-secondary btn-sm"
                >
                  <PenTool size={14} aria-hidden="true" />
                  <span>Draw Slots</span>
                </button>
                <button
                  type="button"
                  onClick={() => navigate(`/admin/parking/${area._id}/bookings`)}
                  className="btn btn-outline btn-sm"
                >
                  <CalendarCheck size={14} aria-hidden="true" />
                  <span>Bookings</span>
                </button>
                <button
                  type="button"
                  onClick={() => navigate(`/admin/parking/${area._id}/edit`)}
                  className="btn btn-outline btn-sm"
                >
                  <Pencil size={14} aria-hidden="true" />
                  <span>Edit</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default AdminDashboard;
