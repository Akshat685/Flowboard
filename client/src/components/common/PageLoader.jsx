import { WifiOff } from 'lucide-react';
import { BrandMark } from './BrandMark';

export function PageLoader({
  title = 'Flowboard',
  message = 'Restoring your session…',
  action = null,
}) {
  return (
    <main
      className="page-loader"
      role={action ? 'alert' : 'status'}
      aria-live="polite"
      aria-busy={!action}
    >
      <div className={`page-loader-card ${action ? 'is-error' : ''}`}>
        <div className="page-loader-emblem">
          <BrandMark size={44} />
        </div>
        {action ? (
          <div
            className="status-badge-icon status-badge-danger page-loader-status-icon"
            aria-hidden="true"
          >
            <WifiOff size={20} />
          </div>
        ) : (
          <span className="spinner spinner-lg" aria-hidden="true" />
        )}
        <h1>{title}</h1>
        <p>{message}</p>
        {!action && (
          <div className="page-loader-bar" aria-hidden="true">
            <span />
          </div>
        )}
        {action && <div className="page-loader-actions">{action}</div>}
      </div>
    </main>
  );
}
