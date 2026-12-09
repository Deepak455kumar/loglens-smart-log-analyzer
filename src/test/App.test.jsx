import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import App from '../App.jsx';

describe('LogLens Application UI & XSS Safety', () => {
  it('renders empty state initially and loads synthetic demo dataset accurately', () => {
    render(<App />);

    expect(screen.getByTestId('empty-dataset-state')).toBeInTheDocument();
    expect(screen.getByTestId('metric-total-value')).toHaveTextContent('0');

    fireEvent.click(screen.getByTestId('load-demo-btn'));

    expect(screen.getByTestId('demo-mode-banner')).toBeInTheDocument();
    expect(screen.getByTestId('metric-total-value')).toHaveTextContent('2,360');
  });

  it('renders untrusted HTML/script strings in uploaded CSV safely as inert plain text', async () => {
    render(<App />);

    const xssPayload = '<img src=x onerror="window.__xssExecuted=true"><script>alert(1)</script>';
    const csvContent = `timestamp,level,service,message\n2026-12-09T12:00:00Z,ERROR,edge-proxy,"${xssPayload.replace(/"/g, '""')}"`;
    const file = new File([csvContent], 'xss-check.csv', { type: 'text/csv' });

    const fileInput = screen.getByTestId('csv-file-input');
    fireEvent.change(fileInput, { target: { files: [file] } });

    await waitFor(() => {
      expect(screen.getByTestId('csv-mode-banner')).toBeInTheDocument();
    });

    const detailMessage = screen.getByTestId('detail-message');
    expect(detailMessage.textContent).toBe(xssPayload);
    expect(detailMessage.querySelector('img')).toBeNull();
    expect(detailMessage.querySelector('script')).toBeNull();
    expect(window.__xssExecuted).toBeUndefined();
  });

  it('shows transparent Coming Soon views for Incidents and Reports without fake controls', () => {
    render(<App />);

    fireEvent.click(screen.getByTestId('nav-incidents'));
    expect(screen.getByTestId('coming-soon-panel')).toHaveTextContent(/Incidents — Coming Soon/i);

    fireEvent.click(screen.getByTestId('nav-reports'));
    expect(screen.getByTestId('coming-soon-panel')).toHaveTextContent(/Reports — Coming Soon/i);

    fireEvent.click(screen.getByTestId('back-to-overview-btn'));
    expect(screen.getByTestId('log-explorer')).toBeInTheDocument();
  });
});
