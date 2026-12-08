import { Link, useNavigate, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  PlusCircle,
  Search,
  Ticket,
  LogOut,
  X
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import './Common.css';

const Navbar = ({ isOpen = false, onClose = () => {} }) => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const handleLogout = () => {
    onClose();
    logout();
    navigate('/login');
  };

  if (!user) return null;

  const isAdmin = user.role === 'admin';

  return (
    <>
      {isOpen && (
        <div
          className="sidebar-backdrop"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      <nav
        className={`navbar ${isOpen ? 'sidebar-open' : ''}`}
        id="main-navbar"
        aria-label="Sidebar Navigation"
      >
        <div className="navbar-container">
          {/* Brand */}
          <div className="sidebar-header">
            <Link
              to={isAdmin ? '/admin' : '/dashboard'}
              className="navbar-brand"
              onClick={onClose}
            >
              <div className="brand-mark">
                <span className="brand-mark-inner">SP</span>
              </div>
              <div className="brand-name">
                <span className="brand-wordmark">SmartPark</span>
                <span className="brand-tagline">Smart Parking</span>
              </div>
            </Link>
            <button
              type="button"
              className="sidebar-close-btn"
              onClick={onClose}
              aria-label="Close navigation menu"
            >
              <X size={18} />
            </button>
          </div>

          {/* Links */}
          <div className="sidebar-nav-section">
            <span className="sidebar-section-label">
              {isAdmin ? 'Management' : 'Navigation'}
            </span>
            <div className="navbar-links">
              {isAdmin ? (
                <>
                  <Link
                    to="/admin"
                    onClick={onClose}
                    className={`nav-link ${location.pathname === '/admin' ? 'active' : ''}`}
                  >
                    <LayoutDashboard size={18} aria-hidden="true" />
                    <span>Dashboard</span>
                  </Link>
                  <Link
                    to="/admin/parking/new"
                    onClick={onClose}
                    className={`nav-link ${location.pathname === '/admin/parking/new' ? 'active' : ''}`}
                  >
                    <PlusCircle size={18} aria-hidden="true" />
                    <span>Add Parking</span>
                  </Link>
                </>
              ) : (
                <>
                  <Link
                    to="/dashboard"
                    onClick={onClose}
                    className={`nav-link ${location.pathname === '/dashboard' ? 'active' : ''}`}
                  >
                    <Search size={18} aria-hidden="true" />
                    <span>Find Parking</span>
                  </Link>
                  <Link
                    to="/my-bookings"
                    onClick={onClose}
                    className={`nav-link ${location.pathname === '/my-bookings' ? 'active' : ''}`}
                  >
                    <Ticket size={18} aria-hidden="true" />
                    <span>My Bookings</span>
                  </Link>
                </>
              )}
            </div>
          </div>

          {/* User + Logout */}
          <div className="navbar-user">
            <div className="user-info">
              <div className="user-avatar" aria-hidden="true">
                {user.name?.charAt(0).toUpperCase()}
              </div>
              <div className="user-details">
                <span className="user-name">{user.name}</span>
                <span className={`user-role ${isAdmin ? 'role-admin' : ''}`}>
                  {isAdmin ? 'Administrator' : 'Member'}
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="btn-logout"
              id="logout-btn"
            >
              <LogOut size={15} aria-hidden="true" />
              <span>Sign out</span>
            </button>
          </div>
        </div>
      </nav>
    </>
  );
};

export default Navbar;
