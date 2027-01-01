import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, X } from 'lucide-react';

export function Modal({ open, onClose, title, subtitle, size = 'md', children }) {
  const titleId = useId();
  const panelRef = useRef(null);
  const closeRef = useRef(onClose);

  // Parents often pass a new onClose on every render. Keep it out of the effect below,
  // or each keystroke would re-run its cleanup and move focus out of the dialog.
  useEffect(() => {
    closeRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!open) return undefined;
    const previousFocus = document.activeElement;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        closeRef.current();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = originalOverflow;
      if (previousFocus && typeof previousFocus.focus === 'function') {
        previousFocus.focus();
      }
    };
  }, [open]);

  if (!open) return null;

  const modal = (
    <div
      className="modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={panelRef}
        className={`modal modal-${size}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <header className="modal-header">
          <div>
            <h2 id={titleId}>{title}</h2>
            {subtitle && <p className="modal-subtitle">{subtitle}</p>}
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-icon modal-close"
            onClick={onClose}
            aria-label="Close dialog"
          >
            <X size={16} aria-hidden="true" />
          </button>
        </header>
        <div className="modal-body">{children}</div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modal, document.body) : modal;
}

// `error` is the parent's latest save error. Dialogs show it only after their own attempt,
// because the page behind an open dialog is covered.
export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  destructive = true,
  busy = false,
  error = '',
  onConfirm,
  onClose,
}) {
  const [attempted, setAttempted] = useState(false);

  useEffect(() => {
    if (open) setAttempted(false);
  }, [open]);

  return (
    <Modal open={open} onClose={onClose} title={title} size="sm">
      <div className="confirm-dialog-body">
        {destructive && (
          <div className="confirm-dialog-icon" aria-hidden="true">
            <AlertTriangle size={20} />
          </div>
        )}
        <p className="confirm-dialog-message">{message}</p>
      </div>
      {attempted && !busy && error && (
        <p className="field-error" role="alert">
          {error}
        </p>
      )}
      <div className="modal-footer">
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          disabled={busy}
          onClick={onClose}
        >
          {cancelLabel}
        </button>
        <button
          type="button"
          className={`btn btn-sm ${destructive ? 'btn-danger' : 'btn-primary'}`}
          disabled={busy}
          autoFocus
          onClick={() => {
            setAttempted(true);
            void onConfirm();
          }}
        >
          {confirmLabel}
        </button>
      </div>
    </Modal>
  );
}

export function PromptDialog({
  open,
  title,
  label,
  initialValue = '',
  placeholder = '',
  multiline = false,
  allowEmpty = false,
  maxLength = 120,
  submitLabel = 'Save',
  busy = false,
  error = '',
  onSubmit,
  onClose,
}) {
  const [value, setValue] = useState(initialValue);
  const [invalid, setInvalid] = useState('');
  const [attempted, setAttempted] = useState(false);
  const initialRef = useRef(initialValue);
  const message = invalid || (attempted && !busy ? error : '');

  useEffect(() => {
    initialRef.current = initialValue;
  }, [initialValue]);

  // Reset only on opening: a live update must not replace what the user is typing.
  useEffect(() => {
    if (open) {
      setValue(initialRef.current ?? '');
      setInvalid('');
      setAttempted(false);
    }
  }, [open]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (busy) return;
    const trimmed = value.trim();
    if (!allowEmpty && !trimmed) {
      setInvalid('Enter a value before saving.');
      return;
    }
    setAttempted(true);
    const result = await onSubmit(allowEmpty ? value : trimmed);
    if (result !== false) onClose();
  };

  return (
    <Modal open={open} onClose={onClose} title={title} size="sm">
      <form className="prompt-dialog-form" onSubmit={handleSubmit}>
        <label className="field">
          <span className="field-label">{label}</span>
          {multiline ? (
            <textarea
              autoFocus
              rows={4}
              maxLength={maxLength}
              placeholder={placeholder}
              value={value}
              disabled={busy}
              onChange={(e) => {
                setValue(e.target.value);
                setInvalid('');
                setAttempted(false);
              }}
            />
          ) : (
            <input
              autoFocus
              type="text"
              maxLength={maxLength}
              placeholder={placeholder}
              value={value}
              disabled={busy}
              onChange={(e) => {
                setValue(e.target.value);
                setInvalid('');
                setAttempted(false);
              }}
            />
          )}
        </label>
        {message && (
          <p className="field-error" role="alert">
            {message}
          </p>
        )}
        <div className="modal-footer">
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            disabled={busy}
            onClick={onClose}
          >
            Cancel
          </button>
          <button type="submit" className="btn btn-primary btn-sm" disabled={busy}>
            {submitLabel}
          </button>
        </div>
      </form>
    </Modal>
  );
}
