import { Loader2 } from 'lucide-react';
import './Common.css';

const Loader = ({ message = 'Loading...' }) => {
  return (
    <div className="loader-container" role="status" aria-live="polite">
      <div className="loader-spinner">
        <Loader2 size={28} className="loader-spin-icon" aria-hidden="true" />
      </div>
      <p className="loader-text">{message}</p>
    </div>
  );
};

export default Loader;
