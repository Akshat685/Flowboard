import { useState, useRef, useEffect, useId, useLayoutEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown } from 'lucide-react';

export function CustomSelect({
  value,
  onChange,
  options,
  disabled = false,
  id,
  label,
  size = 'md',
  align = 'left',
  icon = null,
  portal = false,
  className = '',
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [menuStyle, setMenuStyle] = useState(null);
  const containerRef = useRef(null);
  const triggerRef = useRef(null);
  const dropdownRef = useRef(null);
  const listboxId = useId();

  const updatePosition = useCallback(() => {
    if (!portal || !triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    const minWidth = Math.max(rect.width, 168);
    const spaceBelow = window.innerHeight - rect.bottom;
    const estimatedHeight = Math.min(options.length * 42 + 16, 280);
    const openUpward = spaceBelow < estimatedHeight && rect.top > spaceBelow;

    setMenuStyle({
      position: 'fixed',
      minWidth: `${minWidth}px`,
      ...(align === 'right'
        ? { right: `${Math.max(8, window.innerWidth - rect.right)}px` }
        : { left: `${Math.max(8, rect.left)}px` }),
      ...(openUpward
        ? { bottom: `${window.innerHeight - rect.top + 6}px`, top: 'auto' }
        : { top: `${rect.bottom + 6}px`, bottom: 'auto' }),
      zIndex: 700,
    });
  }, [portal, align, options.length]);

  useLayoutEffect(() => {
    if (isOpen && portal) updatePosition();
  }, [isOpen, portal, updatePosition]);

  useEffect(() => {
    if (!isOpen) return undefined;
    function handleClickOutside(event) {
      const inContainer = containerRef.current?.contains(event.target);
      const inDropdown = dropdownRef.current?.contains(event.target);
      if (!inContainer && !inDropdown) {
        setIsOpen(false);
      }
    }
    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopImmediatePropagation();
        setIsOpen(false);
        triggerRef.current?.focus();
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown, { capture: true });
    if (portal) {
      window.addEventListener('resize', updatePosition);
      window.addEventListener('scroll', updatePosition, true);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown, { capture: true });
      if (portal) {
        window.removeEventListener('resize', updatePosition);
        window.removeEventListener('scroll', updatePosition, true);
      }
    };
  }, [isOpen, portal, updatePosition]);

  const selectedIndex = options.findIndex((opt) => opt.id === value);
  const selectedOption = selectedIndex >= 0 ? options[selectedIndex] : null;

  const moveSelection = (delta) => {
    if (!options.length) return;
    const next = selectedIndex < 0 ? 0 : (selectedIndex + delta + options.length) % options.length;
    onChange(options[next].id);
  };

  const dropdownEl = isOpen ? (
    <ul
      ref={dropdownRef}
      id={listboxId}
      className={`custom-select-dropdown custom-select-align-${align} ${portal ? 'custom-select-portaled' : ''}`}
      style={portal ? menuStyle || undefined : undefined}
      role="listbox"
      aria-label={label || 'Options'}
    >
      {options.map((opt) => {
        const isSelected = value === opt.id;
        return (
          <li
            key={opt.id}
            className={`custom-select-option ${isSelected ? 'selected' : ''}`}
            onClick={() => {
              onChange(opt.id);
              setIsOpen(false);
              triggerRef.current?.focus();
            }}
            role="option"
            aria-selected={isSelected}
          >
            <div className="custom-select-option-main">
              <span className="custom-select-option-row">
                {opt.dot && (
                  <span className={`custom-select-dot dot-${opt.dot}`} aria-hidden="true" />
                )}
                <span className="custom-select-option-label">{opt.label}</span>
              </span>
              {Array.isArray(opt.columns) && opt.columns.length > 0 && (
                <span className="custom-select-option-meta">{opt.columns.join(' · ')}</span>
              )}
              {opt.description && (
                <span className="custom-select-option-meta">{opt.description}</span>
              )}
            </div>
            {isSelected && <Check size={14} className="custom-select-check" aria-hidden="true" />}
          </li>
        );
      })}
    </ul>
  ) : null;

  return (
    <div
      className={`custom-select-container custom-select-${size} ${disabled ? 'disabled' : ''} ${className}`}
      ref={containerRef}
      id={id}
    >
      <button
        ref={triggerRef}
        type="button"
        className={`custom-select-trigger ${isOpen ? 'open' : ''}`}
        onClick={() => !disabled && setIsOpen((prev) => !prev)}
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-controls={listboxId}
        aria-label={label}
        onKeyDown={(e) => {
          if (disabled) return;
          if (e.key === 'Escape') {
            setIsOpen(false);
          } else if (e.key === 'ArrowDown') {
            e.preventDefault();
            if (!isOpen) setIsOpen(true);
            else moveSelection(1);
          } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            if (!isOpen) setIsOpen(true);
            else moveSelection(-1);
          } else if (e.key === 'Home' && isOpen && options.length) {
            e.preventDefault();
            onChange(options[0].id);
          } else if (e.key === 'End' && isOpen && options.length) {
            e.preventDefault();
            onChange(options[options.length - 1].id);
          }
        }}
      >
        <span className="custom-select-trigger-content">
          {icon && (
            <span className="custom-select-leading-icon" aria-hidden="true">
              {icon}
            </span>
          )}
          {selectedOption?.dot && (
            <span className={`custom-select-dot dot-${selectedOption.dot}`} aria-hidden="true" />
          )}
          <span className="custom-select-value">
            {selectedOption ? selectedOption.label : 'Select…'}
          </span>
        </span>
        <ChevronDown size={14} className="custom-select-icon" aria-hidden="true" />
      </button>
      {portal && typeof document !== 'undefined' && dropdownEl
        ? createPortal(dropdownEl, document.body)
        : dropdownEl}
    </div>
  );
}
