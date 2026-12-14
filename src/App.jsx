import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Header from './components/Header.jsx';
import Sidebar from './components/Sidebar.jsx';
import MetricCards from './components/MetricCards.jsx';
import CsvUploader from './components/CsvUploader.jsx';
import SeverityDistribution from './components/SeverityDistribution.jsx';
import LatestSignals from './components/LatestSignals.jsx';
import LogExplorer from './components/LogExplorer.jsx';
import EventDetails from './components/EventDetails.jsx';
import ComingSoonPanel from './components/ComingSoonPanel.jsx';
import Footer from './components/Footer.jsx';
import { DEFAULT_PAGE_SIZE, MAX_LOG_RECORDS } from './utils/constants.js';
import { parseCsvLogContent, validateCsvFileMeta } from './utils/logParser.js';
import {
  calculateLogMetrics,
  deriveLatestSignals,
  filterAndSortLogs,
} from './utils/logAnalytics.js';
import { detectRepeatedAuthFailures } from './utils/incidentDetection.js';
import { generateSyntheticDemoLogs } from './data/demoLogs.js';
import { AlertTriangle, CheckCircle2, Sparkles } from 'lucide-react';

function readFileAsUtf8Text(file) {
  if (typeof file.text === 'function') {
    return file.text();
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(new Error('Unable to read the selected file.'));
    reader.readAsText(file, 'UTF-8');
  });
}

export default function App() {
  const [activeView, setActiveView] = useState('overview');
  const [records, setRecords] = useState([]);
  const [datasetMode, setDatasetMode] = useState('empty'); // 'empty' | 'demo' | 'csv'
  const [datasetLabel, setDatasetLabel] = useState('');
  const [malformedRows, setMalformedRows] = useState([]);
  const [truncatedRecordLimit, setTruncatedRecordLimit] = useState(false);
  const [uploadError, setUploadError] = useState(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [severityFilter, setSeverityFilter] = useState('ALL');
  const [sortField, setSortField] = useState('timestamp');
  const [sortDirection, setSortDirection] = useState('desc');
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedRecordId, setSelectedRecordId] = useState(null);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const searchInputRef = useRef(null);

  const metrics = useMemo(() => calculateLogMetrics(records), [records]);

  const filteredRecords = useMemo(
    () =>
      filterAndSortLogs(records, {
        searchQuery,
        severityFilter,
        sortField,
        sortDirection,
      }),
    [records, searchQuery, severityFilter, sortField, sortDirection]
  );

  const authFailureCandidates = useMemo(
    () => detectRepeatedAuthFailures(records),
    [records]
  );

  const latestSignals = useMemo(
    () => deriveLatestSignals(records, { authFailureCandidates }),
    [records, authFailureCandidates]
  );

  const selectedEvent = useMemo(() => {
    if (!selectedRecordId) {
      return null;
    }
    return records.find((r) => r.id === selectedRecordId) || null;
  }, [records, selectedRecordId]);

  const handleLoadDemo = useCallback(() => {
    const synthetic = generateSyntheticDemoLogs();
    setRecords(synthetic);
    setDatasetMode('demo');
    setDatasetLabel('Synthetic Demo Dataset');
    setMalformedRows([]);
    setTruncatedRecordLimit(false);
    setUploadError(null);
    setSearchQuery('');
    setSeverityFilter('ALL');
    setSortField('timestamp');
    setSortDirection('desc');
    setCurrentPage(1);
    if (activeView === 'incidents' || activeView === 'reports') {
      setActiveView('overview');
    }
    // Select newest event by default
    const sorted = filterAndSortLogs(synthetic, {
      sortField: 'timestamp',
      sortDirection: 'desc',
    });
    setSelectedRecordId(sorted[0]?.id ?? null);
  }, [activeView]);

  const handleClearDataset = useCallback(() => {
    setRecords([]);
    setDatasetMode('empty');
    setDatasetLabel('');
    setMalformedRows([]);
    setTruncatedRecordLimit(false);
    setUploadError(null);
    setSearchQuery('');
    setSeverityFilter('ALL');
    setCurrentPage(1);
    setSelectedRecordId(null);
  }, []);

  const handleFileSelected = useCallback(async (file) => {
    setUploadError(null);
    const metaCheck = validateCsvFileMeta(file);
    if (!metaCheck.valid) {
      setUploadError(metaCheck.error);
      return;
    }

    try {
      const text = await readFileAsUtf8Text(file);
      const result = parseCsvLogContent(text);
      if (!result.ok) {
        setUploadError(result.error);
        return;
      }

      setRecords(result.records);
      setDatasetMode('csv');
      setDatasetLabel(file.name);
      setMalformedRows(result.malformedRows);
      setTruncatedRecordLimit(result.truncatedRecordLimit);
      setSearchQuery('');
      setSeverityFilter('ALL');
      setSortField('timestamp');
      setSortDirection('desc');
      setCurrentPage(1);

      const sorted = filterAndSortLogs(result.records, {
        sortField: 'timestamp',
        sortDirection: 'desc',
      });
      setSelectedRecordId(sorted[0]?.id ?? null);
    } catch {
      setUploadError('Unable to read the CSV file. Ensure it is a valid UTF-8 encoded text file.');
    }
  }, []);

  const handleSearchChange = useCallback((value) => {
    setSearchQuery(value);
    setCurrentPage(1);
  }, []);

  const handleSeverityChange = useCallback((level) => {
    setSeverityFilter(level);
    setCurrentPage(1);
  }, []);

  const handleResetFilters = useCallback(() => {
    setSearchQuery('');
    setSeverityFilter('ALL');
    setCurrentPage(1);
  }, []);

  const handleToggleSort = useCallback(
    (field) => {
      if (sortField === field) {
        setSortDirection((prev) => (prev === 'desc' ? 'asc' : 'desc'));
      } else {
        setSortField(field);
        setSortDirection(field === 'timestamp' ? 'desc' : 'asc');
      }
      setCurrentPage(1);
    },
    [sortField]
  );

  const handleSelectSignal = useCallback((signal) => {
    if (signal.filterLevel) {
      setSeverityFilter(signal.filterLevel);
      setSearchQuery('');
    } else if (signal.searchTerm) {
      setSeverityFilter('ALL');
      setSearchQuery(signal.searchTerm);
    }
    if (signal.targetRecordId) {
      setSelectedRecordId(signal.targetRecordId);
    }
    setCurrentPage(1);
  }, []);

  // Keyboard shortcuts: '/' search, Up/Down navigate current page rows, Esc clear
  useEffect(() => {
    const onKeyDown = (event) => {
      const tag = document.activeElement?.tagName?.toLowerCase();
      const isTyping = tag === 'input' || tag === 'textarea' || tag === 'select';

      if (event.key === '/' && !isTyping) {
        event.preventDefault();
        searchInputRef.current?.focus();
        return;
      }

      if (event.key === 'Escape') {
        if (mobileNavOpen) {
          setMobileNavOpen(false);
          return;
        }
        if (isTyping && document.activeElement) {
          document.activeElement.blur();
        }
        if (searchQuery) {
          setSearchQuery('');
          setCurrentPage(1);
        }
        return;
      }

      if (!isTyping && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
        if (filteredRecords.length === 0) {
          return;
        }
        const totalPages = Math.max(1, Math.ceil(filteredRecords.length / DEFAULT_PAGE_SIZE));
        const safePage = Math.min(currentPage, totalPages);
        const startIdx = (safePage - 1) * DEFAULT_PAGE_SIZE;
        const visibleSlice = filteredRecords.slice(startIdx, startIdx + DEFAULT_PAGE_SIZE);
        if (visibleSlice.length === 0) {
          return;
        }

        event.preventDefault();
        const curIdx = visibleSlice.findIndex((r) => r.id === selectedRecordId);
        let nextIdx = 0;
        if (event.key === 'ArrowDown') {
          nextIdx = curIdx < 0 ? 0 : Math.min(curIdx + 1, visibleSlice.length - 1);
        } else {
          nextIdx = curIdx <= 0 ? 0 : curIdx - 1;
        }
        setSelectedRecordId(visibleSlice[nextIdx].id);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [filteredRecords, currentPage, selectedRecordId, searchQuery, mobileNavOpen]);

  return (
    <div className="ll-app-shell">
      <Header
        datasetMode={datasetMode}
        onLoadDemo={handleLoadDemo}
        onClearDataset={handleClearDataset}
        mobileNavOpen={mobileNavOpen}
        onToggleMobileNav={() => setMobileNavOpen((open) => !open)}
      />

      <div className="ll-workspace">
        <Sidebar
          activeView={activeView}
          onSelectView={setActiveView}
          mobileNavOpen={mobileNavOpen}
          onCloseMobileNav={() => setMobileNavOpen(false)}
        />

        <main className="ll-main" id="main-content">
          {activeView === 'incidents' || activeView === 'reports' ? (
            <ComingSoonPanel
              viewId={activeView}
              onBackToOverview={() => setActiveView('overview')}
            />
          ) : (
            <>
              {activeView === 'overview' ? (
                <div className="ll-top-command-grid">
                  <div className="ll-top-left">
                    <div className="ll-hero">
                      <div className="ll-hero-heading-row">
                        <h1 className="ll-hero-title">
                          Understand your logs.{' '}
                          <span className="ll-hero-accent">Find the signal.</span>
                        </h1>

                        {datasetMode === 'demo' && (
                          <span
                            className="ll-active-mode-badge ll-active-mode-badge--demo"
                            data-testid="demo-mode-banner"
                          >
                            <Sparkles size={14} aria-hidden="true" />
                            <span>Demo Mode Active ({records.length.toLocaleString()} synthetic logs)</span>
                          </span>
                        )}

                        {datasetMode === 'csv' && (
                          <span
                            className="ll-active-mode-badge ll-active-mode-badge--csv"
                            data-testid="csv-mode-banner"
                          >
                            <CheckCircle2 size={14} aria-hidden="true" />
                            <span>
                              Loaded: {datasetLabel} ({records.length.toLocaleString()} records)
                            </span>
                          </span>
                        )}
                      </div>

                      <p className="ll-hero-subtitle">
                        Upload a CSV log file, explore events locally, and quickly spot errors,
                        warnings, and operational patterns without sending data to any server.
                      </p>
                    </div>

                    {(malformedRows.length > 0 || truncatedRecordLimit) && (
                      <div
                        className="ll-warning-banner"
                        role="status"
                        data-testid="import-warning-banner"
                      >
                        <AlertTriangle size={16} aria-hidden="true" />
                        <div>
                          {malformedRows.length > 0 && (
                            <span>
                              Skipped <strong>{malformedRows.length}</strong> malformed CSV row
                              {malformedRows.length === 1 ? '' : 's'} (CSV line{' '}
                              {malformedRows
                                .slice(0, 4)
                                .map((m) => m.csvLineNumber)
                                .join(', ')}
                              {malformedRows.length > 4 ? '…' : ''}) to prevent corrupting analysis.{' '}
                            </span>
                          )}
                          {truncatedRecordLimit && (
                            <span>
                              Dataset capped at the first {MAX_LOG_RECORDS.toLocaleString()} valid
                              records for browser responsiveness.
                            </span>
                          )}
                        </div>
                      </div>
                    )}

                    <MetricCards
                      metrics={metrics}
                      onQuickFilter={(lvl) => handleSeverityChange(lvl)}
                    />

                    <div className="ll-mid-row">
                      <CsvUploader
                        onFileSelected={handleFileSelected}
                        uploadError={uploadError}
                      />
                      <SeverityDistribution metrics={metrics} />
                    </div>
                  </div>

                  <div className="ll-top-right">
                    <LatestSignals
                      signals={latestSignals}
                      hasRecords={records.length > 0}
                      onSelectSignal={handleSelectSignal}
                    />
                  </div>
                </div>
              ) : (
                <div className="ll-explorer-focused-bar" data-testid="explorer-focused-header">
                  <div className="ll-focused-bar-info">
                    <h1 className="ll-focused-title">Log Explorer Workspace</h1>
                    {datasetMode === 'demo' && (
                      <span
                        className="ll-active-mode-badge ll-active-mode-badge--demo"
                        data-testid="demo-mode-banner"
                      >
                        <Sparkles size={13} aria-hidden="true" />
                        <span>Demo Mode ({records.length.toLocaleString()} records)</span>
                      </span>
                    )}
                    {datasetMode === 'csv' && (
                      <span
                        className="ll-active-mode-badge ll-active-mode-badge--csv"
                        data-testid="csv-mode-banner"
                      >
                        <CheckCircle2 size={13} aria-hidden="true" />
                        <span>
                          {datasetLabel} ({records.length.toLocaleString()} records)
                        </span>
                      </span>
                    )}
                  </div>
                  <CsvUploader
                    onFileSelected={handleFileSelected}
                    uploadError={uploadError}
                    compact
                  />
                </div>
              )}

              <div className="ll-bottom-explorer-grid">
                <LogExplorer
                  totalRecordsCount={records.length}
                  filteredRecords={filteredRecords}
                  metrics={metrics}
                  searchQuery={searchQuery}
                  onSearchChange={handleSearchChange}
                  severityFilter={severityFilter}
                  onSeverityChange={handleSeverityChange}
                  sortField={sortField}
                  sortDirection={sortDirection}
                  onToggleSort={handleToggleSort}
                  currentPage={currentPage}
                  pageSize={DEFAULT_PAGE_SIZE}
                  onPageChange={setCurrentPage}
                  selectedRecordId={selectedRecordId}
                  onSelectRecord={(rec) => setSelectedRecordId(rec.id)}
                  searchInputRef={searchInputRef}
                  onResetFilters={handleResetFilters}
                />

                <EventDetails selectedEvent={selectedEvent} />
              </div>
            </>
          )}
        </main>
      </div>

      <Footer datasetMode={datasetMode} datasetLabel={datasetLabel} />
    </div>
  );
}
