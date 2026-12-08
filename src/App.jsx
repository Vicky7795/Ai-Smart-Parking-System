import { useState } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { Menu } from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext';
import Navbar from './components/common/Navbar';
import ProtectedRoute from './components/common/ProtectedRoute';
import Login from './components/auth/Login';
import Register from './components/auth/Register';
import AdminDashboard from './components/admin/AdminDashboard';
import ParkingForm from './components/admin/ParkingForm';
import SlotDrawer from './components/admin/SlotDrawer';
import BookingHistory from './components/admin/BookingHistory';
import SlotManager from './components/admin/SlotManager';
import UserDashboard from './components/user/UserDashboard';
import ParkingView from './components/user/ParkingView';
import MyBookings from './components/user/MyBookings';
import Loader from './components/common/Loader';
import './App.css';

function getPageTitle(pathname) {
  if (pathname === '/admin') return 'Dashboard';
  if (pathname === '/admin/parking/new') return 'Add Parking Area';
  if (/^\/admin\/parking\/[^/]+\/edit$/.test(pathname)) return 'Edit Parking Area';
  if (/^\/admin\/parking\/[^/]+\/slots$/.test(pathname)) return 'Slot Drawer';
  if (/^\/admin\/parking\/[^/]+\/bookings$/.test(pathname)) return 'Booking History';
  if (/^\/admin\/parking\/[^/]+\/manage$/.test(pathname)) return 'Slot Manager';
  if (pathname === '/dashboard') return 'Find Parking';
  if (/^\/parking\/[^/]+$/.test(pathname)) return 'Parking Details';
  if (pathname === '/my-bookings') return 'My Bookings';
  return 'SmartPark';
}

function AppRoutes() {
  const { user, loading } = useAuth();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  if (loading) {
    return <Loader message="Loading SmartPark..." />;
  }

  const isAdmin = user?.role === 'admin';
  const pageTitle = getPageTitle(location.pathname);

  return (
    <div className={user ? 'app-shell' : ''}>
      <Navbar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      <div className={user ? 'app-main' : ''}>
        {user && (
          <header className="app-topbar no-print">
            <div className="topbar-left">
              <button
                type="button"
                className="topbar-menu-btn"
                onClick={() => setSidebarOpen(true)}
                aria-label="Open navigation menu"
              >
                <Menu size={18} />
              </button>
              <h2 className="topbar-title">{pageTitle}</h2>
            </div>

            <div className="topbar-right">
              <div className="topbar-user-pill">
                <div className="topbar-user-meta">
                  <span className="topbar-user-name">{user.name}</span>
                  <span className="topbar-user-role">
                    {isAdmin ? 'Administrator' : 'Member'}
                  </span>
                </div>
                <div className="user-avatar" aria-hidden="true">
                  {user.name?.charAt(0).toUpperCase()}
                </div>
              </div>
            </div>
          </header>
        )}

        <main className={`app-content ${user ? 'app-content--authed' : ''}`}>
          <Routes>
            {/* Public Routes */}
            <Route path="/login" element={user ? <Navigate to={user.role === 'admin' ? '/admin' : '/dashboard'} /> : <Login />} />
            <Route path="/register" element={user ? <Navigate to={user.role === 'admin' ? '/admin' : '/dashboard'} /> : <Register />} />

            {/* Admin Routes */}
            <Route path="/admin" element={<ProtectedRoute role="admin"><AdminDashboard /></ProtectedRoute>} />
            <Route path="/admin/parking/new" element={<ProtectedRoute role="admin"><ParkingForm /></ProtectedRoute>} />
            <Route path="/admin/parking/:id/edit" element={<ProtectedRoute role="admin"><ParkingForm /></ProtectedRoute>} />
            <Route path="/admin/parking/:id/slots" element={<ProtectedRoute role="admin"><SlotDrawer /></ProtectedRoute>} />
            <Route path="/admin/parking/:id/bookings" element={<ProtectedRoute role="admin"><BookingHistory /></ProtectedRoute>} />
            <Route path="/admin/parking/:id/manage" element={<ProtectedRoute role="admin"><SlotManager /></ProtectedRoute>} />

            {/* User Routes */}
            <Route path="/dashboard" element={<ProtectedRoute role="user"><UserDashboard /></ProtectedRoute>} />
            <Route path="/parking/:id" element={<ProtectedRoute role="user"><ParkingView /></ProtectedRoute>} />
            <Route path="/my-bookings" element={<ProtectedRoute role="user"><MyBookings /></ProtectedRoute>} />

            {/* Default Redirect */}
            <Route path="/" element={<Navigate to={user ? (user.role === 'admin' ? '/admin' : '/dashboard') : '/login'} />} />
            <Route path="*" element={<Navigate to="/" />} />
          </Routes>
        </main>
      </div>
    </div>
  );
}

function App() {
  return (
    <Router>
      <AuthProvider>
        <div className="app">
          <AppRoutes />
        </div>
      </AuthProvider>
    </Router>
  );
}

export default App;
