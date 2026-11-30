import { ChangeEvent, useState } from 'react';
import { CloudUpload, Copy, Download, RotateCcw, Trash2, Upload, X } from 'lucide-react';
import { StudyState } from '../types/jee';

interface CloudSyncModalProps {
  open: boolean;
  state: StudyState;
  onClose: () => void;
  onSetSyncUrl: (url: string) => void;
  onImportState: (incoming: Partial<StudyState>) => boolean;
  onResetProgress: () => void;
  onRestoreDemo: () => void;
  onShowToast: (msg: string) => void;
}

const APPS_SCRIPT_SNIPPET = `function doGet(){return ContentService.createTextOutput(PropertiesService.getScriptProperties().getProperty('jee')||'{}');}
function doPost(e){PropertiesService.getScriptProperties().setProperty('jee',e.postData.contents);return ContentService.createTextOutput('OK');}`;

export function CloudSyncModal({
  open,
  state,
  onClose,
  onSetSyncUrl,
  onImportState,
  onResetProgress,
  onRestoreDemo,
  onShowToast,
}: CloudSyncModalProps) {
  const [urlInput, setUrlInput] = useState(state.syncUrl);
  const [showB64Input, setShowB64Input] = useState(false);
  const [b64Code, setB64Code] = useState('');
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);

  if (!open) return null;

  async function handlePush() {
    const trimmed = urlInput.trim();
    onSetSyncUrl(trimmed);
    if (!trimmed) {
      onShowToast('Enter Apps Script URL first');
      return;
    }
    setIsSyncing(true);
    try {
      await fetch(trimmed, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain' },
        body: JSON.stringify(state),
      });
      onShowToast('Pushed to Google Sheet');
    } catch {
      onShowToast('Sync push failed — check Apps Script CORS/access');
    } finally {
      setIsSyncing(false);
    }
  }

  async function handlePull() {
    const trimmed = urlInput.trim();
    onSetSyncUrl(trimmed);
    if (!trimmed) {
      onShowToast('Enter Apps Script URL first');
      return;
    }
    setIsSyncing(true);
    try {
      const res = await fetch(trimmed);
      const data = (await res.json()) as Partial<StudyState>;
      if (onImportState(data)) {
        onShowToast('Pulled from Google Sheet');
      } else {
        onShowToast('No valid study data found at endpoint');
      }
    } catch {
      onShowToast('Sync pull failed');
    } finally {
      setIsSyncing(false);
    }
  }

  function handleCopyB64() {
    const code = btoa(unescape(encodeURIComponent(JSON.stringify(state))));
    navigator.clipboard?.writeText(code);
    onShowToast('Base64 sync code copied');
  }

  function handleRestoreB64() {
    if (!showB64Input) {
      setShowB64Input(true);
      return;
    }
    try {
      const decoded = JSON.parse(
        decodeURIComponent(escape(atob(b64Code.trim())))
      ) as Partial<StudyState>;
      if (onImportState(decoded)) {
        setB64Code('');
        setShowB64Input(false);
        onShowToast('Progress restored from sync code');
      } else {
        onShowToast('Invalid sync code format');
      }
    } catch {
      onShowToast('Invalid Base64 sync code');
    }
  }

  function handleExportJson() {
    const blob = new Blob([JSON.stringify(state, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'jee-autopilot-backup.json';
    a.click();
    URL.revokeObjectURL(url);
    onShowToast('Exported JSON backup');
  }

  function handleImportFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as Partial<StudyState>;
        if (onImportState(parsed)) {
          onShowToast('JSON backup imported');
        } else {
          onShowToast('Invalid JSON structure');
        }
      } catch {
        onShowToast('Could not parse JSON file');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  }

  return (
    <>
      <div
        className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-4"
        role="dialog"
        aria-modal="true"
        aria-labelledby="sync-modal-title"
        onClick={onClose}
      >
        <div
          className="w-full max-w-md bg-surface-lowest rounded-2xl p-5 shadow-xl border border-outline-variant/40 flex flex-col gap-4 max-h-[88vh] overflow-y-auto"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CloudUpload className="w-5 h-5 text-primary" />
              <h3 id="sync-modal-title" className="text-[18px] font-bold text-on-surface">
                Cloud Sync &amp; Backup
              </h3>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close sync modal"
              className="w-10 h-10 rounded-lg bg-surface-container flex items-center justify-center text-on-surface-variant hover:text-on-surface"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Google Sheets Sync */}
          <div className="flex flex-col gap-2.5 bg-surface-low rounded-xl p-3.5">
            <span className="text-[13px] font-semibold text-on-surface">
              Google Sheets Sync (Apps Script)
            </span>
            <input
              type="url"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="https://script.google.com/macros/s/.../exec"
              className="w-full rounded-lg bg-surface-lowest border border-outline-variant/40 px-3 py-2 font-mono text-[12px] text-on-surface placeholder:text-outline focus:outline-2 focus:outline-primary"
            />
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={isSyncing}
                onClick={handlePush}
                className="min-h-[40px] bg-primary text-on-primary rounded-lg text-[12px] font-semibold hover:opacity-95 disabled:opacity-60"
              >
                Push to Sheet
              </button>
              <button
                type="button"
                disabled={isSyncing}
                onClick={handlePull}
                className="min-h-[40px] bg-surface-container text-on-surface rounded-lg text-[12px] font-semibold hover:opacity-90 disabled:opacity-60"
              >
                Pull from Sheet
              </button>
            </div>
            <details className="pt-1">
              <summary className="text-[12px] font-semibold text-primary cursor-pointer select-none">
                10-Line Apps Script Guide
              </summary>
              <div className="mt-2 bg-surface-lowest rounded-lg p-2.5 flex flex-col gap-2 border border-outline-variant/30">
                <pre className="font-mono text-[11px] text-on-surface-variant overflow-x-auto whitespace-pre-wrap">
                  {APPS_SCRIPT_SNIPPET}
                </pre>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(APPS_SCRIPT_SNIPPET);
                    onShowToast('Apps Script copied');
                  }}
                  className="self-end px-3 py-1.5 rounded-lg bg-primary-fixed text-on-primary-fixed-variant text-[11px] font-semibold flex items-center gap-1"
                >
                  <Copy className="w-3.5 h-3.5" />
                  Copy Script
                </button>
              </div>
            </details>
          </div>

          {/* 1-Click Base64 Sync Code */}
          <div className="flex flex-col gap-2 bg-surface-low rounded-xl p-3.5">
            <span className="text-[13px] font-semibold text-on-surface">
              1-Click Base64 Sync Code
            </span>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleCopyB64}
                className="min-h-[40px] bg-secondary-container text-on-secondary-container rounded-lg text-[12px] font-semibold"
              >
                Copy Sync Code
              </button>
              <button
                type="button"
                onClick={handleRestoreB64}
                className="min-h-[40px] bg-surface-container text-on-surface rounded-lg text-[12px] font-semibold"
              >
                {showB64Input ? 'Apply Code' : 'Restore Code'}
              </button>
            </div>
            {showB64Input && (
              <input
                type="text"
                value={b64Code}
                onChange={(e) => setB64Code(e.target.value)}
                placeholder="Paste base64 sync code here..."
                className="w-full rounded-lg bg-surface-lowest border border-outline-variant/40 px-3 py-2 font-mono text-[12px] text-on-surface focus:outline-2 focus:outline-primary"
              />
            )}
          </div>

          {/* JSON Export / Import */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={handleExportJson}
              className="min-h-[42px] bg-surface-container text-on-surface rounded-lg text-[12px] font-semibold flex items-center justify-center gap-1.5"
            >
              <Download className="w-4 h-4" />
              Export JSON
            </button>
            <label className="min-h-[42px] bg-surface-container text-on-surface rounded-lg text-[12px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer">
              <Upload className="w-4 h-4" />
              Import JSON
              <input
                type="file"
                accept="application/json"
                className="hidden"
                onChange={handleImportFile}
              />
            </label>
          </div>

          {/* Demo & Reset Actions */}
          <div className="grid grid-cols-2 gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                onRestoreDemo();
                onClose();
                onShowToast('Restored default JEE sample data');
              }}
              className="min-h-[42px] bg-surface-low text-on-surface rounded-lg text-[12px] font-semibold flex items-center justify-center gap-1.5"
            >
              <RotateCcw className="w-4 h-4" />
              Sample Preset
            </button>
            <button
              type="button"
              onClick={() => setShowResetConfirm(true)}
              className="min-h-[42px] bg-error-container text-on-error-container rounded-lg text-[12px] font-semibold flex items-center justify-center gap-1.5"
            >
              <Trash2 className="w-4 h-4" />
              Reset Progress
            </button>
          </div>
        </div>
      </div>

      {/* Reset Confirmation Modal */}
      {showResetConfirm && (
        <div
          className="fixed inset-0 z-[60] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="reset-confirm-title"
        >
          <div className="w-full max-w-sm bg-surface-lowest rounded-2xl p-5 shadow-2xl border border-outline-variant/40 flex flex-col gap-4">
            <div className="flex items-center gap-2.5 text-error">
              <Trash2 className="w-5 h-5" />
              <h4 id="reset-confirm-title" className="text-[17px] font-bold">
                Reset All Progress?
              </h4>
            </div>
            <p className="text-[13px] text-on-surface-variant leading-relaxed">
              This will clear all chapter statuses, PYQ flags, revision logs, and logged
              mock mistakes. This action cannot be undone.
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setShowResetConfirm(false)}
                className="min-h-[42px] bg-surface-container text-on-surface rounded-lg text-[13px] font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onResetProgress();
                  setShowResetConfirm(false);
                  onClose();
                  onShowToast('All progress reset');
                }}
                className="min-h-[42px] bg-error text-on-error rounded-lg text-[13px] font-semibold"
              >
                Yes, Reset
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
