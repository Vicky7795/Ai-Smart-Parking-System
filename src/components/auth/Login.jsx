import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Check, Eye, EyeOff, AlertCircle } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import './Auth.css';

const Login = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const userData = await login(email, password);
      navigate(userData.role === 'admin' ? '/admin' : '/dashboard');
    } catch (err) {
      setError(err.response?.data?.message || 'Login failed. Please check your credentials.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      {/* Left Image Hero Panel */}
      <div className="auth-hero">
        <img
          src="/parking-hero.png"
          alt="SmartPark multi-level parking"
          className="auth-hero-img"
        />
        <div className="auth-hero-overlay">
          <div className="auth-hero-brand">
            <div className="auth-hero-logo-mark">SP</div>
            <span className="auth-hero-logo-text">SmartPark</span>
          </div>

          <div className="auth-hero-content">
            <h2 className="auth-hero-headline">
              Find a spot. Book it. Park.
            </h2>
            <p className="auth-hero-sub">
              Real-time parking availability, seamless reservations, and instant entry.
            </p>

            <ul className="auth-hero-features">
              <li className="auth-hero-feature">
                <span className="auth-hero-check" aria-hidden="true">
                  <Check size={13} strokeWidth={2.5} />
                </span>
                <span>Live CCTV slot availability</span>
              </li>
              <li className="auth-hero-feature">
                <span className="auth-hero-check" aria-hidden="true">
                  <Check size={13} strokeWidth={2.5} />
                </span>
                <span>Pre-book and pay securely</span>
              </li>
              <li className="auth-hero-feature">
                <span className="auth-hero-check" aria-hidden="true">
                  <Check size={13} strokeWidth={2.5} />
                </span>
                <span>QR digital tickets</span>
              </li>
            </ul>
          </div>

          <p className="auth-hero-footer">
            SmartPark · Intelligent Parking Management
          </p>
        </div>
      </div>

      {/* Right Card Panel */}
      <div className="auth-panel">
        <div className="auth-card auth-card--login fade-in">
          <div className="auth-header">
            <h1 className="auth-heading">Sign in</h1>
            <p className="auth-subtitle">Enter your credentials to access your account.</p>
          </div>

          {error && (
            <div className="alert alert-error" role="alert">
              <AlertCircle size={16} aria-hidden="true" style={{ flexShrink: 0, marginTop: '2px' }} />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="auth-form" id="login-form">
            <div className="form-group">
              <label className="form-label" htmlFor="login-email">Email address</label>
              <input
                type="email"
                className="form-input"
                id="login-email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoComplete="email"
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="login-password">Password</label>
              <div className="password-input-wrap">
                <input
                  type={showPassword ? 'text' : 'password'}
                  className="form-input"
                  id="login-password"
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  autoComplete="current-password"
                />
                <button
                  type="button"
                  className="password-toggle-btn"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              className="btn btn-primary btn-lg auth-btn"
              id="login-submit"
              disabled={loading}
            >
              {loading ? (
                <span className="btn-loading">
                  <span className="btn-spinner" aria-hidden="true"></span>
                  Signing in...
                </span>
              ) : 'Sign in'}
            </button>
          </form>

          <div className="auth-footer">
            <p>
              Don&apos;t have an account?{' '}
              <Link to="/register" className="auth-link">Create one</Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Login;
