import React from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  ListFilter,
  Search,
  X,
} from 'lucide-react';
import { DEFAULT_PAGE_SIZE } from '../utils/constants.js';

function buildPageNumbers(currentPage, totalPages) {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, idx) => idx + 1);
  }
  const pages = [1];
  const start = Math.max(2, currentPage - 1);
  const end = Math.min(totalPages - 1, currentPage + 1);

  if (start > 2) {
    pages.push('ellipsis-left');
  }
  for (let p = start; p <= end; p += 1) {
    pages.push(p);
  }
  if (end < totalPages - 1) {
    pages.push('ellipsis-right');
  }
  pages.push(totalPages);
  return pages;
}

export default function LogExplorer({
  totalRecordsCount,
  filteredRecords,
  metrics,
  searchQuery,
  onSearchChange,
  severityFilter,
  onSeverityChange,
  sortField,
  sortDirection,
  onToggleSort,
  currentPage,
  pageSize = DEFAULT_PAGE_SIZE,
  onPageChange,
  selectedRecordId,
  onSelectRecord,
  searchInputRef,
  onResetFilters,
}) {
  const totalFiltered = filteredRecords.length;
  const totalPages = Math.max(1, Math.ceil(totalFiltered / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const startIndex = (safePage - 1) * pageSize;
  const pageSlice = filteredRecords.slice(startIndex, startIndex + pageSize);

  const isFiltered = searchQuery.trim() !== '' || severityFilter !== 'ALL';

  const filterButtons = [
    { id: 'ALL', label: 'All', count: metrics.total, alwaysShow: true },
    {
      id: 'CRITICAL',
      label: 'Critical',
      count: metrics.counts.CRITICAL,
      alwaysShow: false,
    },
    { id: 'ERROR', label: 'Error', count: metrics.counts.ERROR, alwaysShow: true },
    { id: 'WARN', label: 'Warn', count: metrics.counts.WARN, alwaysShow: true },
    { id: 'INFO', label: 'Info', count: metrics.counts.INFO, alwaysShow: true },
    { id: 'DEBUG', label: 'Debug', count: metrics.counts.DEBUG, alwaysShow: false },
    {
      id: 'UNKNOWN',
      label: 'Unknown',
      count: metrics.counts.UNKNOWN,
      alwaysShow: false,
    },
  ].filter((btn) => btn.alwaysShow || btn.count > 0 || severityFilter === btn.id);

  const renderSortIcon = (field) => {
    if (sortField !== field) {
      return <ArrowUpDown size={13} aria-hidden="true" />;
    }
    return sortDirection === 'asc' ? (
      <ArrowUp size={13} aria-hidden="true" />
    ) : (
      <ArrowDown size={13} aria-hidden="true" />
    );
  };

  const getAriaSort = (field) => {
    if (sortField !== field) {
      return 'none';
    }
    return sortDirection === 'asc' ? 'ascending' : 'descending';
  };

  const pageNumbers = buildPageNumbers(safePage, totalPages);

  return (
    <section
      className="ll-card ll-explorer-card"
      aria-label="Searchable log explorer"
      data-testid="log-explorer"
    >
      <div className="ll-explorer-toolbar">
        <div className="ll-explorer-title-wrap">
          <ListFilter size={18} className="ll-icon-cyan" aria-hidden="true" />
          <h2 className="ll-section-title">Log Explorer</h2>
        </div>

        <div className="ll-search-box">
          <Search size={15} className="ll-search-icon" aria-hidden="true" />
          <input
            ref={searchInputRef}
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder='Search logs (e.g., "error", "auth-service", "timeout")'
            aria-label="Search log messages and services"
            data-testid="log-search-input"
          />
          {searchQuery && (
            <button
              type="button"
              className="ll-search-clear"
              onClick={() => onSearchChange('')}
              aria-label="Clear search query"
            >
              <X size={14} />
            </button>
          )}
        </div>

        <div className="ll-severity-pills" role="group" aria-label="Filter by severity">
          {filterButtons.map((btn) => {
            const active = severityFilter === btn.id;
            return (
              <button
                key={btn.id}
                type="button"
                className={`ll-filter-pill ${active ? 'll-filter-pill--active' : ''}`}
                onClick={() => onSeverityChange(btn.id)}
                aria-pressed={active}
                data-testid={`filter-pill-${btn.id.toLowerCase()}`}
              >
                {btn.label} ({btn.count.toLocaleString()})
              </button>
            );
          })}
        </div>
      </div>

      {isFiltered && totalRecordsCount > 0 && (
        <div className="ll-filter-status-bar" data-testid="filter-status-bar">
          <span>
            Filtered view: <strong>{totalFiltered.toLocaleString()}</strong> matching event
            {totalFiltered === 1 ? '' : 's'} out of{' '}
            <strong>{totalRecordsCount.toLocaleString()}</strong> total dataset records
          </span>
          <button
            type="button"
            className="ll-link-btn"
            onClick={onResetFilters}
            data-testid="reset-filters-btn"
          >
            Reset filters
          </button>
        </div>
      )}

      <div className="ll-table-scroll">
        <table className="ll-table" data-testid="log-table">
          <thead>
            <tr>
              <th scope="col" className="ll-col-num">
                #
              </th>
              <th
                scope="col"
                className="ll-col-ts"
                aria-sort={getAriaSort('timestamp')}
              >
                <button
                  type="button"
                  className="ll-sort-btn"
                  onClick={() => onToggleSort('timestamp')}
                  data-testid="sort-timestamp-btn"
                >
                  <span>Timestamp</span>
                  {renderSortIcon('timestamp')}
                </button>
              </th>
              <th scope="col" className="ll-col-level">
                Level
              </th>
              <th
                scope="col"
                className="ll-col-service"
                aria-sort={getAriaSort('service')}
              >
                <button
                  type="button"
                  className="ll-sort-btn"
                  onClick={() => onToggleSort('service')}
                  data-testid="sort-service-btn"
                >
                  <span>Service</span>
                  {renderSortIcon('service')}
                </button>
              </th>
              <th scope="col" className="ll-col-msg">
                Message
              </th>
            </tr>
          </thead>

          <tbody>
            {totalRecordsCount === 0 ? (
              <tr>
                <td colSpan={5} className="ll-table-empty" data-testid="empty-dataset-state">
                  <div className="ll-empty-message">
                    <strong>No log dataset loaded.</strong>
                    <span>
                      Upload a UTF-8 CSV file above or click <em>Load Demo Logs</em> in the top
                      right to explore 2,360 synthetic events locally.
                    </span>
                  </div>
                </td>
              </tr>
            ) : pageSlice.length === 0 ? (
              <tr>
                <td colSpan={5} className="ll-table-empty" data-testid="no-matching-logs-state">
                  <div className="ll-empty-message">
                    <strong>No matching log records found.</strong>
                    <span>Try broadening your search terms or clearing the active severity filter.</span>
                  </div>
                </td>
              </tr>
            ) : (
              pageSlice.map((record) => {
                const isSelected = record.id === selectedRecordId;
                return (
                  <tr
                    key={record.id}
                    className={`ll-log-row ${isSelected ? 'll-log-row--selected' : ''}`}
                    onClick={() => onSelectRecord(record)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onSelectRecord(record);
                      }
                    }}
                    tabIndex={0}
                    aria-selected={isSelected}
                    data-testid={`log-row-${record.rowNumber}`}
                  >
                    <td className="ll-col-num">{record.rowNumber}</td>
                    <td className="ll-col-ts">
                      {record.timestampValid ? (
                        <span className="ll-mono-ts">{record.timestamp}</span>
                      ) : (
                        <span className="ll-invalid-ts" title="Unparseable or invalid timestamp">
                          <AlertTriangle size={13} aria-hidden="true" />
                          <span>{record.timestamp}</span>
                        </span>
                      )}
                    </td>
                    <td className="ll-col-level">
                      <span className={`ll-sev-badge ll-sev-badge--${record.level.toLowerCase()}`}>
                        {record.level}
                      </span>
                    </td>
                    <td className="ll-col-service">
                      <span className="ll-service-name">{record.service}</span>
                    </td>
                    <td className="ll-col-msg">
                      <div className="ll-msg-preview">{record.message}</div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <div className="ll-pagination-bar">
        <div className="ll-pagination-summary" data-testid="pagination-summary">
          {totalFiltered === 0 ? (
            <span>Showing 0 events</span>
          ) : (
            <span>
              Showing <strong>{startIndex + 1}</strong> –{' '}
              <strong>{Math.min(startIndex + pageSlice.length, totalFiltered)}</strong> of{' '}
              <strong>{totalFiltered.toLocaleString()}</strong>{' '}
              {isFiltered ? `matching events (${totalRecordsCount.toLocaleString()} total)` : 'events'}
            </span>
          )}
        </div>

        {totalFiltered > 0 && (
          <nav className="ll-pagination-controls" aria-label="Log table pagination">
            <button
              type="button"
              className="ll-page-btn"
              disabled={safePage <= 1}
              onClick={() => onPageChange(safePage - 1)}
              data-testid="page-prev-btn"
            >
              <ChevronLeft size={14} aria-hidden="true" />
              <span>Prev</span>
            </button>

            {pageNumbers.map((item) =>
              typeof item === 'string' ? (
                <span key={item} className="ll-page-ellipsis" aria-hidden="true">
                  …
                </span>
              ) : (
                <button
                  key={item}
                  type="button"
                  className={`ll-page-num ${item === safePage ? 'll-page-num--active' : ''}`}
                  onClick={() => onPageChange(item)}
                  aria-current={item === safePage ? 'page' : undefined}
                  data-testid={`page-num-${item}`}
                >
                  {item}
                </button>
              )
            )}

            <button
              type="button"
              className="ll-page-btn"
              disabled={safePage >= totalPages}
              onClick={() => onPageChange(safePage + 1)}
              data-testid="page-next-btn"
            >
              <span>Next</span>
              <ChevronRight size={14} aria-hidden="true" />
            </button>
          </nav>
        )}
      </div>
    </section>
  );
}
