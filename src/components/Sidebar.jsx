import React from 'react';
import { AlertTriangle, BarChart3, Info, LayoutGrid, Search } from 'lucide-react';
import { APP_VERSION } from '../utils/constants.js';

const NAV_ITEMS = [
  { id: 'overview', label: 'Overview', icon: LayoutGrid, comingSoon: false },
  { id: 'explorer', label: 'Log Explorer', icon: Search, comingSoon: false },
  { id: 'incidents', label: 'Incidents', icon: AlertTriangle, comingSoon: true },
  { id: 'reports', label: 'Reports', icon: BarChart3, comingSoon: true },
];

export default function Sidebar({ activeView, onSelectView, mobileNavOpen, onCloseMobileNav }) {
  const handleSelect = (viewId) => {
    onSelectView(viewId);
    if (mobileNavOpen) {
      onCloseMobileNav();
    }
  };

  return (
    <>
      {mobileNavOpen && (
        <div
          className="ll-sidebar-backdrop"
          onClick={onCloseMobileNav}
          aria-hidden="true"
        />
      )}
      <aside
        className={`ll-sidebar ${mobileNavOpen ? 'll-sidebar--open' : ''}`}
        aria-label="Primary navigation"
      >
        <nav className="ll-nav">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                className={`ll-nav-item ${isActive ? 'll-nav-item--active' : ''} ${
                  item.comingSoon ? 'll-nav-item--soon' : ''
                }`}
                onClick={() => handleSelect(item.id)}
                aria-current={isActive ? 'page' : undefined}
                data-testid={`nav-${item.id}`}
              >
                <span className="ll-nav-item-main">
                  <Icon size={18} aria-hidden="true" />
                  <span>{item.label}</span>
                </span>
                {item.comingSoon && (
                  <span className="ll-soon-badge" aria-label="Coming Soon">
                    Soon
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="ll-sidebar-bottom">
          <div className="ll-wave-art" aria-hidden="true">
            <svg viewBox="0 0 220 90" fill="none">
              <path
                d="M0 64 C 45 26, 90 82, 145 42 C 175 20, 198 25, 220 14"
                stroke="url(#waveGrad1)"
                strokeWidth="1.5"
                strokeDasharray="2 4"
              />
              <path
                d="M0 74 C 52 38, 98 86, 152 48 C 180 28, 202 34, 220 24"
                stroke="url(#waveGrad2)"
                strokeWidth="1.5"
                strokeDasharray="2 5"
              />
              <path
                d="M0 54 C 40 18, 86 74, 138 34 C 168 14, 195 18, 220 8"
                stroke="url(#waveGrad1)"
                strokeWidth="1.2"
                strokeDasharray="1.5 4.5"
                opacity="0.65"
              />
              <defs>
                <linearGradient id="waveGrad1" x1="0" y1="0" x2="220" y2="0" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#00E5FF" stopOpacity="0.1" />
                  <stop offset="50%" stopColor="#00F0D0" stopOpacity="0.75" />
                  <stop offset="100%" stopColor="#00E5FF" stopOpacity="0.15" />
                </linearGradient>
                <linearGradient id="waveGrad2" x1="0" y1="0" x2="220" y2="0" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#00E5FF" stopOpacity="0.05" />
                  <stop offset="55%" stopColor="#38BDF8" stopOpacity="0.5" />
                  <stop offset="100%" stopColor="#00F0D0" stopOpacity="0.1" />
                </linearGradient>
              </defs>
            </svg>
          </div>

          <div className="ll-sidebar-meta">
            <div className="ll-version-title">LogLens {APP_VERSION}</div>
            <div className="ll-version-sub">
              <span>Functional MVP • Local Mode</span>
              <Info size={13} aria-hidden="true" />
            </div>
          </div>
        </div>
      </aside>
    </>
  );
}
