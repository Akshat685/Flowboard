import { Link } from 'react-router-dom';
import { ArrowLeft, Compass } from 'lucide-react';

export default function NotFoundPage() {
  return (
    <main id="main-content" tabIndex={-1} className="page-loader">
      <div className="page-loader-card not-found-card">
        <div className="status-badge-icon" aria-hidden="true">
          <Compass size={26} />
        </div>
        <span className="eyebrow mono">ERROR 404</span>
        <h1>Page not found</h1>
        <p>The link may be outdated, or the board no longer exists at this address.</p>
        <div className="page-loader-actions">
          <Link to="/boards" className="btn btn-primary">
            <ArrowLeft size={15} aria-hidden="true" />
            Go to boards
          </Link>
        </div>
      </div>
    </main>
  );
}
