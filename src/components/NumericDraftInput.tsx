import React, { useState, useEffect } from 'react';

interface NumericDraftInputProps {
  value: number;
  onValueChange: (nextVal: number) => void;
  min?: number;
  max?: number;
  allowNegative?: boolean;
  fallbackOnEmpty?: number;
  formatDecimals?: number;
  placeholder?: string;
  className?: string;
  disabled?: boolean;
  ariaLabel?: string;
  title?: string;
  onEnter?: () => void;
  autoFocus?: boolean;
}

export function parsePolishNumber(raw: string): number | null {
  const cleaned = raw.trim().replace(/\s+/g, '').replace(/,/g, '.');
  if (!cleaned || cleaned === '.' || cleaned === '-' || cleaned === '-.') {
    return null;
  }
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : null;
}

function formatNumberForDraft(val: number, decimals?: number): string {
  if (!Number.isFinite(val)) return '0';
  if (decimals !== undefined) {
    return Number(val.toFixed(decimals)).toString();
  }
  // Avoid floating point noise like 94.29280000000001
  return Number(val.toPrecision(12)).toString();
}

export const NumericDraftInput: React.FC<NumericDraftInputProps> = ({
  value,
  onValueChange,
  min,
  max,
  allowNegative = false,
  fallbackOnEmpty = 0,
  formatDecimals,
  placeholder,
  className = '',
  disabled = false,
  ariaLabel,
  title,
  onEnter,
  autoFocus = false,
}) => {
  const effectiveMin = min !== undefined ? min : allowNegative ? undefined : 0;
  const [isFocused, setIsFocused] = useState(false);
  const [draft, setDraft] = useState<string>(() =>
    Number.isFinite(value) ? formatNumberForDraft(value, formatDecimals) : ''
  );

  // Sync external updates whenever input is NOT actively focused
  useEffect(() => {
    if (!isFocused) {
      setDraft(Number.isFinite(value) ? formatNumberForDraft(value, formatDecimals) : '');
    }
  }, [value, isFocused, formatDecimals]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const nextRaw = e.target.value;
    // Allow empty string, digits, spaces, commas, dots (and leading minus if allowNegative)
    const pattern = allowNegative ? /^-?[0-9.,\s]*$/ : /^[0-9.,\s]*$/;
    if (!pattern.test(nextRaw)) {
      return;
    }
    setDraft(nextRaw);

    if (nextRaw.trim() === '' || nextRaw.trim() === '-') {
      onValueChange(fallbackOnEmpty);
      return;
    }

    const parsed = parsePolishNumber(nextRaw);
    if (parsed !== null) {
      let clamped = parsed;
      if (effectiveMin !== undefined && clamped < effectiveMin) clamped = effectiveMin;
      if (max !== undefined && clamped > max) clamped = max;
      onValueChange(clamped);
    }
  };

  const handleBlur = () => {
    setIsFocused(false);
    const parsed = parsePolishNumber(draft);
    let finalVal = parsed !== null ? parsed : fallbackOnEmpty;
    if (effectiveMin !== undefined && finalVal < effectiveMin) finalVal = effectiveMin;
    if (max !== undefined && finalVal > max) finalVal = max;
    if (!Number.isFinite(finalVal)) finalVal = fallbackOnEmpty;

    onValueChange(finalVal);
    setDraft(formatNumberForDraft(finalVal, formatDecimals));
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      if (onEnter) {
        e.preventDefault();
        handleBlur();
        onEnter();
      }
    }
  };

  return (
    <input
      type="text"
      inputMode="decimal"
      value={draft}
      disabled={disabled}
      placeholder={placeholder}
      aria-label={ariaLabel}
      title={title}
      autoFocus={autoFocus}
      onFocus={(e) => {
        setIsFocused(true);
        e.target.select();
      }}
      onBlur={handleBlur}
      onChange={handleChange}
      onKeyDown={handleKeyDown}
      className={className}
    />
  );
};
