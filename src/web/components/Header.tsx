import React from 'react';

interface HeaderProps {
  onNewListing?: () => void;
  title: string;
  subtitle: string;
  /** Leave out on pages that have nothing to search. */
  searchPlaceholder?: string;
  searchQuery: string;
  onSearchChange: (q: string) => void;
}

export const Header: React.FC<HeaderProps> = ({
  onNewListing,
  title,
  subtitle,
  searchPlaceholder,
  searchQuery,
  onSearchChange,
}) => {
  return (
    <header className="page-header">
      {/* Page Title */}
      <div className="page-title">
        <h2 style={{
          fontSize: '20px',
          fontWeight: 800,
          color: 'var(--text-main)',
          letterSpacing: '-0.3px',
          lineHeight: 1.2,
        }}>
          {title}
        </h2>
        <p style={{
          fontSize: '12px',
          color: 'var(--text-muted)',
          fontWeight: 500,
        }}>
          {subtitle}
        </p>
      </div>

      {/* Center Search Input */}
      {searchPlaceholder ? <div style={{
        flex: '0 1 420px',
        position: 'relative',
        display: 'flex',
        alignItems: 'center',
      }}>
        <span style={{
          position: 'absolute',
          left: '14px',
          fontSize: '15px',
          color: 'var(--text-light)',
          pointerEvents: 'none',
        }}>
          🔍
        </span>
        <input
          type="text"
          placeholder={searchPlaceholder}
          aria-label={searchPlaceholder}
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          style={{
            width: '100%',
            height: '42px',
            backgroundColor: 'var(--bg-main)',
            border: '1px solid var(--border-color)',
            borderRadius: 'var(--radius-full)',
            paddingLeft: '40px',
            paddingRight: '16px',
            fontSize: '13px',
            color: 'var(--text-main)',
            outline: 'none',
            transition: 'border-color 0.2s ease, box-shadow 0.2s ease',
          }}
          onFocus={(e) => {
            e.currentTarget.style.borderColor = 'var(--primary)';
            e.currentTarget.style.boxShadow = '0 0 0 3px rgba(79, 70, 229, 0.15)';
          }}
          onBlur={(e) => {
            e.currentTarget.style.borderColor = 'var(--border-color)';
            e.currentTarget.style.boxShadow = 'none';
          }}
        />
      </div> : null}

      {onNewListing ? (
        <button type="button" onClick={onNewListing} className="btn btn-primary" style={{ fontSize: '13px', padding: '9px 16px' }}>
          ＋ New Listing
        </button>
      ) : null}
    </header>
  );
};
