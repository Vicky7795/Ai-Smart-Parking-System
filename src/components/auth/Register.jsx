import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Check, Eye, EyeOff, AlertCircle } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import './Auth.css';

const Register = () => {
  const [formData, setFormData] = useState({
    name: '', email: '', password: '', confirmPassword: '', phone: '', role: 'user'
  });
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { register } = useAuth();
  const navigate = useNavigate();

  const handleChange = (e) => setFormData({ ...formData, [e.target.name]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (formData.password !== formData.confirmPassword) {
      setError('Passwords do not match');
      return;
    }
    if (formData.password.length < 6) {
      setError('Password must be at least 6 characters');
      return;
    }
    setLoading(true);
    try {
      const userData = {
        name: formData.name,
        email: formData.email,
        password: formData.password,
        phone: formData.phone,
        role: formData.role
      };
      const result = await register(userData);
      navigate(result.role === 'admin' ? '/admin' : '/dashboard');
    } catch (err) {
      setError(err.response?.data?.message || 'Registration failed. Please try again.');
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
        <div className="auth-card auth-card--register fade-in">
          <div className="auth-header">
            <h1 className="auth-heading">Create account</h1>
            <p className="auth-subtitle">Fill in your details to get started.</p>
          </div>

          {error && (
            <div className="alert alert-error" role="alert">
              <AlertCircle size={16} aria-hidden="true" style={{ flexShrink: 0, marginTop: '2px' }} />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="auth-form" id="register-form">
            <div className="form-group">
              <label className="form-label" htmlFor="register-name">Full name</label>
              <input
                type="text"
                className="form-input"
                id="register-name"
                name="name"
                placeholder="Your full name"
                value={formData.name}
                onChange={handleChange}
                required
                autoComplete="name"
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="register-email">Email address</label>
              <input
                type="email"
                className="form-input"
                id="register-email"
                name="email"
                placeholder="you@example.com"
                value={formData.email}
                onChange={handleChange}
                required
                autoComplete="email"
              />
            </div>

            <div className="form-row">
              <div className="form-group">
                <label className="form-label" htmlFor="register-password">Password</label>
                <div className="password-input-wrap">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    className="form-input"
                    id="register-password"
                    name="password"
                    placeholder="Min 6 characters"
                    value={formData.password}
                    onChange={handleChange}
                    required
                    autoComplete="new-password"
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

              <div className="form-group">
                <label className="form-label" htmlFor="register-confirm-password">Confirm password</label>
                <div className="password-input-wrap">
                  <input
                    type={showConfirmPassword ? 'text' : 'password'}
                    className="form-input"
                    id="register-confirm-password"
                    name="confirmPassword"
                    placeholder="Re-enter password"
                    value={formData.confirmPassword}
                    onChange={handleChange}
                    required
                    autoComplete="new-password"
                  />
                  <button
                    type="button"
                    className="password-toggle-btn"
                    onClick={() => setShowConfirmPassword((prev) => !prev)}
                    aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                  >
                    {showConfirmPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label className="form-label" htmlFor="register-phone">Phone number</label>
                <input
                  type="tel"
                  className="form-input"
                  id="register-phone"
                  name="phone"
                  placeholder="Your phone number"
                  value={formData.phone}
                  onChange={handleChange}
                  required
                  autoComplete="tel"
                />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="register-role">Account type</label>
                <select
                  className="form-input"
                  id="register-role"
                  name="role"
                  value={formData.role}
                  onChange={handleChange}
                >
                  <option value="user">Car Owner</option>
                  <option value="admin">Parking Owner</option>
                </select>
              </div>
            </div>

            <button
              type="submit"
              className="btn btn-primary btn-lg auth-btn"
              id="register-submit"
              disabled={loading}
            >
              {loading ? (
                <span className="btn-loading">
                  <span className="btn-spinner" aria-hidden="true"></span>
                  Creating account...
                </span>
              ) : 'Create account'}
            </button>
          </form>

          <div className="auth-footer">
            <p>
              Already have an account?{' '}
              <Link to="/login" className="auth-link">Sign in</Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Register;
