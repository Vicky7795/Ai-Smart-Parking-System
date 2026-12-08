import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import axios from 'axios';
import {
  ArrowLeft,
  CheckCircle2,
  CarFront,
  Clock,
  Layers,
  PenTool,
  CalendarCheck,
  Cpu,
  Unlock,
  Loader2,
  SquareParking,
  AlertCircle
} from 'lucide-react';
import './Admin.css';

const SlotManager = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [parkingArea, setParkingArea] = useState(null);
  const [slots, setSlots] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionLoading, setActionLoading] = useState(null);

  const fetchData = useCallback(async () => {
    try {
      const res = await axios.get(`/api/parking/${id}?t=${Date.now()}`);
      setParkingArea(res.data);
      setSlots(res.data.slots || []);
      setError('');
    } catch (err) {
      console.error('Failed to fetch data:', err);
      setError(err.response?.data?.message || 'Failed to load slots.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    const initialTimer = setTimeout(() => {
      fetchData();
    }, 0);
    // Poll slot status from MongoDB every 2 seconds to keep admin UI live
    const interval = setInterval(fetchData, 2000);
    return () => {
      clearTimeout(initialTimer);
      clearInterval(interval);
    };
  }, [fetchData]);

  const freeSlot = async (slotId) => {
    setActionLoading(slotId);
    try {
      await axios.put(`/api/parking/${id}/slots/${slotId}/free`);
      await fetchData();
    } catch (err) {
      console.error('Failed to free slot:', err);
      setError(err.response?.data?.message || 'Failed to free slot.');
    } finally {
      setActionLoading(null);
    }
  };

  const toggleSlotStatus = async (slotId, currentStatus) => {
    const newStatus = currentStatus === 'occupied' ? 'empty' : 'occupied';
    setActionLoading(slotId);
    try {
      await axios.put(`/api/parking/${id}/slots/${slotId}/status`, { status: newStatus });
      await fetchData();
    } catch (err) {
      console.error('Failed to update slot:', err);
      setError(err.response?.data?.message || 'Failed to update slot status.');
    } finally {
      setActionLoading(null);
    }
  };

  if (loading) {
    return (
      <div className="admin-loading">
        <Loader2 size={28} className="loader-spin-icon" style={{ color: 'var(--primary)' }} aria-hidden="true" />
        <p>Loading slots...</p>
      </div>
    );
  }

  const emptySlots = slots.filter((s) => s.status === 'empty');
  const occupiedSlots = slots.filter((s) => s.status === 'occupied');
  const reservedSlots = slots.filter((s) => s.status === 'reserved');

  return (
    <div className="slot-manager-page">
      <div className="page-header-bar" style={{ marginBottom: 0 }}>
        <div>
          <button type="button" onClick={() => navigate('/admin')} className="pf-back">
            <ArrowLeft size={14} aria-hidden="true" />
            <span>Back to Dashboard</span>
          </button>
          <h1 className="page-header-title">Slot Manager</h1>
          <p className="page-header-subtitle">
            {parkingArea?.name} — Monitor and manage individual parking slots.
          </p>
        </div>
      </div>

      {error && (
        <div className="alert alert-error" role="alert" style={{ marginBottom: 0 }}>
          <AlertCircle size={16} aria-hidden="true" style={{ flexShrink: 0, marginTop: '2px' }} />
          <span>{error}</span>
        </div>
      )}

      {/* Stats */}
      <div className="stats-grid fade-in" style={{ marginBottom: 0 }}>
        <div className="stat-card">
          <div className="stat-card-top">
            <span className="stat-label">Available</span>
            <span className="stat-icon" aria-hidden="true" style={{ background: 'var(--success-soft)', color: 'var(--success)' }}>
              <CheckCircle2 size={18} />
            </span>
          </div>
          <div className="stat-value">{emptySlots.length}</div>
        </div>
        <div className="stat-card">
          <div className="stat-card-top">
            <span className="stat-label">Occupied</span>
            <span className="stat-icon" aria-hidden="true" style={{ background: 'var(--danger-soft)', color: 'var(--danger)' }}>
              <CarFront size={18} />
            </span>
          </div>
          <div className="stat-value">{occupiedSlots.length}</div>
        </div>
        <div className="stat-card">
          <div className="stat-card-top">
            <span className="stat-label">Reserved</span>
            <span className="stat-icon" aria-hidden="true" style={{ background: 'var(--warning-soft)', color: 'var(--warning)' }}>
              <Clock size={18} />
            </span>
          </div>
          <div className="stat-value">{reservedSlots.length}</div>
        </div>
        <div className="stat-card">
          <div className="stat-card-top">
            <span className="stat-label">Total Slots</span>
            <span className="stat-icon" aria-hidden="true">
              <Layers size={18} />
            </span>
          </div>
          <div className="stat-value">{slots.length}</div>
        </div>
      </div>

      {/* Action Buttons + Legend */}
      <div className="manager-actions fade-in">
        <div className="manager-actions-group">
          <button type="button" onClick={() => navigate(`/admin/parking/${id}/slots`)} className="btn btn-primary btn-sm">
            <PenTool size={14} aria-hidden="true" />
            <span>Draw Slots</span>
          </button>
          <button type="button" onClick={() => navigate(`/admin/parking/${id}/bookings`)} className="btn btn-secondary btn-sm">
            <CalendarCheck size={14} aria-hidden="true" />
            <span>View Bookings</span>
          </button>
        </div>

        <div className="manager-actions-group">
          <div className="slot-legend">
            <div className="legend-item"><span className="legend-dot empty"></span><span>Available</span></div>
            <div className="legend-item"><span className="legend-dot occupied"></span><span>Occupied</span></div>
            <div className="legend-item"><span className="legend-dot reserved"></span><span>Reserved</span></div>
          </div>

          {parkingArea?.cctvUrl && (
            <span className="badge badge-success">
              <Cpu size={13} aria-hidden="true" />
              <span>AI Auto-Detect Active</span>
            </span>
          )}
        </div>
      </div>

      {/* Slots Grid */}
      {slots.length === 0 ? (
        <div className="empty-state fade-in">
          <div className="empty-icon">
            <SquareParking size={22} />
          </div>
          <h3>No Slots Created</h3>
          <p>Use the Slot Drawer to draw parking slot boundaries on the CCTV frame.</p>
          <button type="button" onClick={() => navigate(`/admin/parking/${id}/slots`)} className="btn btn-primary">
            <PenTool size={15} aria-hidden="true" />
            <span>Draw Slots</span>
          </button>
        </div>
      ) : (
        <div className="manager-slots-grid">
          {slots.map((slot) => (
            <div key={slot._id} className={`manager-slot-card ${slot.status}`}>
              <div className="msc-header">
                <span className={`msc-status-indicator ${slot.status}`}></span>
                <h3 className="msc-number">{slot.slotNumber}</h3>
                <span
                  className={`badge badge-${
                    slot.status === 'empty'
                      ? 'success'
                      : slot.status === 'occupied'
                      ? 'danger'
                      : 'warning'
                  }`}
                >
                  {slot.status === 'empty' ? 'Available' : slot.status}
                </span>
              </div>

              <div className="msc-actions">
                {slot.status === 'reserved' ? (
                  <button
                    type="button"
                    onClick={() => freeSlot(slot._id)}
                    className="btn btn-secondary btn-sm"
                    disabled={actionLoading === slot._id}
                    id={`free-slot-${slot.slotNumber}`}
                  >
                    {actionLoading === slot._id ? (
                      <Loader2 size={14} className="loader-spin-icon" aria-hidden="true" />
                    ) : (
                      <Unlock size={14} aria-hidden="true" />
                    )}
                    <span>Free Slot</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => toggleSlotStatus(slot._id, slot.status)}
                    className={`btn btn-sm ${slot.status === 'occupied' ? 'btn-secondary' : 'btn-danger'}`}
                    disabled={actionLoading === slot._id}
                  >
                    {actionLoading === slot._id ? (
                      <Loader2 size={14} className="loader-spin-icon" aria-hidden="true" />
                    ) : slot.status === 'occupied' ? (
                      <CheckCircle2 size={14} aria-hidden="true" />
                    ) : (
                      <CarFront size={14} aria-hidden="true" />
                    )}
                    <span>{slot.status === 'occupied' ? 'Mark Empty' : 'Mark Occupied'}</span>
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default SlotManager;
