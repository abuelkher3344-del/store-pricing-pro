import { useEffect, useState } from 'react';
import { normalizeNumericString, parseSafeNumber } from '../utils/formatters';

interface NumericInputProps {
  id: string;
  value: number;
  onChange: (value: number) => void;
  placeholder?: string;
  suffix?: string;
  className?: string;
  allowNegative?: boolean;
  decimals?: number;
  min?: number;
  max?: number;
  ariaLabel?: string;
}

function formatForEditing(value: number, decimals = 4): string {
  if (!Number.isFinite(value)) return '0';
  return String(Number(value.toFixed(decimals)));
}

export function NumericInput({
  id,
  value,
  onChange,
  placeholder = '0',
  suffix,
  className = '',
  allowNegative = false,
  decimals = 4,
  min = 0,
  max,
  ariaLabel,
}: NumericInputProps) {
  const [text, setText] = useState<string>(() => (value === 0 ? '' : formatForEditing(value, decimals)));
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    if (!focused) {
      setText(value === 0 ? '' : formatForEditing(value, decimals));
    }
  }, [value, focused, decimals]);

  const handleChange = (raw: string) => {
    const normalized = normalizeNumericString(raw);
    const cleaned = allowNegative
      ? normalized.replace(/[^0-9.-]/g, '')
      : normalized.replace(/[^0-9.]/g, '');

    // Keep at most one decimal point
    const parts = cleaned.split('.');
    const safeText = parts.length > 2 ? `${parts[0]}.${parts.slice(1).join('')}` : cleaned;

    setText(safeText);

    if (safeText === '' || safeText === '.' || safeText === '-') {
      onChange(0);
      return;
    }

    let parsed = parseSafeNumber(safeText, 0, allowNegative);
    if (typeof min === 'number' && !allowNegative && parsed < min) {
      parsed = min;
    }
    if (typeof max === 'number' && parsed > max) {
      parsed = max;
    }
    onChange(parsed);
  };

  const handleBlur = () => {
    setFocused(false);
    setText(value === 0 ? '' : formatForEditing(value, decimals));
  };

  return (
    <div className="input-wrapper">
      <input
        id={id}
        type="text"
        inputMode="decimal"
        dir="ltr"
        value={text}
        placeholder={placeholder}
        aria-label={ariaLabel}
        className={`input-control tabular ${suffix ? 'has-suffix' : ''} ${className}`}
        onFocus={(e) => {
          setFocused(true);
          e.currentTarget.select();
        }}
        onBlur={handleBlur}
        onChange={(e) => handleChange(e.target.value)}
      />
      {suffix ? <span className="input-suffix">{suffix}</span> : null}
    </div>
  );
}
