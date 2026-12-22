import { Component } from 'react';
import { AlertTriangle, RotateCw } from 'lucide-react';

export class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError)
      return (
        <main className="page-loader">
          <div className="page-loader-card" role="alert">
            <div className="status-badge-icon status-badge-danger" aria-hidden="true">
              <AlertTriangle size={24} />
            </div>
            <h1>Something went wrong</h1>
            <p>An unexpected error occurred. Your data is safe.</p>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => window.location.reload()}
            >
              <RotateCw size={15} aria-hidden="true" />
              Reload page
            </button>
          </div>
        </main>
      );
    return this.props.children;
  }
}
