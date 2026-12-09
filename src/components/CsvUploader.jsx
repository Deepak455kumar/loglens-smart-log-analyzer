import React, { useRef, useState } from 'react';
import { AlertOctagon, CloudUpload, FileSpreadsheet } from 'lucide-react';

export default function CsvUploader({ onFileSelected, uploadError, compact = false }) {
  const fileInputRef = useRef(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleInputChange = (event) => {
    const file = event.target.files?.[0];
    if (file) {
      onFileSelected(file);
    }
    // Reset input value so re-uploading the same filename triggers onChange
    event.target.value = '';
  };

  const handleDragOver = (event) => {
    event.preventDefault();
    event.stopPropagation();
    if (!isDragging) {
      setIsDragging(true);
    }
  };

  const handleDragLeave = (event) => {
    event.preventDefault();
    event.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (event) => {
    event.preventDefault();
    event.stopPropagation();
    setIsDragging(false);
    const file = event.dataTransfer?.files?.[0];
    if (file) {
      onFileSelected(file);
    }
  };

  const triggerBrowse = () => {
    fileInputRef.current?.click();
  };

  const handleKeyDown = (event) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      triggerBrowse();
    }
  };

  if (compact) {
    return (
      <div className="ll-uploader-compact">
        <input
          ref={fileInputRef}
          type="file"
          accept=".csv,text/csv"
          className="ll-sr-only"
          onChange={handleInputChange}
          data-testid="csv-file-input"
          aria-label="Upload CSV log file"
        />
        <button type="button" className="ll-btn ll-btn--outline" onClick={triggerBrowse}>
          <CloudUpload size={16} aria-hidden="true" />
          <span>Upload CSV</span>
        </button>
        {uploadError && (
          <div className="ll-upload-error ll-upload-error--inline" role="alert">
            <AlertOctagon size={15} aria-hidden="true" />
            <span>{uploadError}</span>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="ll-uploader-wrapper">
      <div
        className={`ll-uploader-dropzone ${isDragging ? 'll-uploader-dropzone--active' : ''}`}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={triggerBrowse}
        onKeyDown={handleKeyDown}
        role="button"
        tabIndex={0}
        aria-label="Upload Log File (CSV). Drag and drop a CSV log file here, or press Enter to browse."
        data-testid="csv-dropzone"
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".csv,text/csv"
          className="ll-sr-only"
          onChange={handleInputChange}
          data-testid="csv-file-input"
          tabIndex={-1}
        />

        <div className="ll-uploader-cloud" aria-hidden="true">
          <CloudUpload size={34} />
        </div>

        <div className="ll-uploader-copy">
          <div className="ll-uploader-title">Upload Log File (CSV)</div>
          <div className="ll-uploader-sub">
            Drag &amp; drop a UTF-8 CSV log file here, or{' '}
            <span className="ll-uploader-link">click to browse</span>
          </div>
          <div className="ll-uploader-hint">
            Required columns: <code>timestamp,level,service,message</code> (max 10 MB)
          </div>
        </div>

        <div className="ll-uploader-badge" aria-hidden="true">
          <FileSpreadsheet size={28} />
          <span>CSV</span>
        </div>
      </div>

      {uploadError && (
        <div className="ll-upload-error" role="alert" data-testid="csv-upload-error">
          <AlertOctagon size={16} aria-hidden="true" />
          <span>{uploadError}</span>
        </div>
      )}
    </div>
  );
}
