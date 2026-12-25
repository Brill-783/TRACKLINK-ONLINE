import React from 'react';

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, info) { console.error('[ErrorBoundary]', error, info); }

  render() {
    if (this.state.hasError) {
      return (
        <div
          style={{
            minHeight: '100vh',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 24,
            background: '#F5F8FA',
            fontFamily: 'Inter, Roboto, Arial, sans-serif',
          }}
        >
          <div
            style={{
              width: '100%',
              maxWidth: 400,
              background: '#FFFFFF',
              border: '1px solid #DDE3E8',
              borderRadius: 14,
              padding: 28,
              textAlign: 'center',
              boxShadow: '0 8px 24px rgba(32, 43, 56, 0.06)',
            }}
          >
            <h2
              style={{
                margin: '0 0 10px',
                fontSize: 20,
                fontWeight: 600,
                color: '#202B38',
              }}
            >
              Something needs a quick refresh
            </h2>
            <p
              style={{
                margin: '0 0 20px',
                fontSize: 14,
                lineHeight: 1.5,
                color: '#64748B',
              }}
            >
              Click to refresh the page and continue viewing your workspace smoothly.
              {this.state.error ? ` Error: ${this.state.error.message || this.state.error}` : ''}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              style={{
                border: 0,
                borderRadius: 8,
                padding: '11px 20px',
                background: '#20AAB2',
                color: '#FFFFFF',
                fontSize: 14,
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              Click to refresh the page
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
