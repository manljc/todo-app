import { useId, useRef } from 'react';
import { Calendar, Clock } from './Icons';
import {
  addDaysToDateString,
  getTodayDateString,
  parseDirectDateInput,
  parseDirectTimeInput,
} from '../utils/dateTime';

interface DateTimeHybridInputProps {
  dateText: string;
  timeText: string;
  onDateTextChange: (next: string) => void;
  onTimeTextChange: (next: string) => void;
  dateError?: string | null;
  timeError?: string | null;
  compact?: boolean;
}

const DATE_PRESETS = [
  { label: '오늘', offset: 0 },
  { label: '내일', offset: 1 },
  { label: '모레', offset: 2 },
  { label: '+1주', offset: 7 },
] as const;

const TIME_PRESETS = [
  { label: '종일', value: '' },
  { label: '09:00', value: '09:00' },
  { label: '14:00', value: '14:00' },
  { label: '18:00', value: '18:00' },
  { label: '21:00', value: '21:00' },
] as const;

export function DateTimeHybridInput({
  dateText,
  timeText,
  onDateTextChange,
  onTimeTextChange,
  dateError,
  timeError,
  compact = false,
}: DateTimeHybridInputProps) {
  const dateInputId = useId();
  const timeInputId = useId();
  const nativeDateRef = useRef<HTMLInputElement>(null);
  const nativeTimeRef = useRef<HTMLInputElement>(null);

  const parsedDate = parseDirectDateInput(dateText);
  const parsedTime = parseDirectTimeInput(timeText);

  const openNativePicker = (input: HTMLInputElement | null) => {
    if (!input) return;
    if (typeof input.showPicker === 'function') {
      try {
        input.showPicker();
        return;
      } catch {
        input.focus();
      }
    }
    input.focus();
    input.click();
  };

  const handleDateBlur = () => {
    if (!dateText.trim()) return;
    const parseResult = parseDirectDateInput(dateText);
    if (parseResult.ok) {
      onDateTextChange(parseResult.value);
    }
  };

  const handleTimeBlur = () => {
    if (!timeText.trim()) return;
    const parseResult = parseDirectTimeInput(timeText);
    if (parseResult.ok) {
      onTimeTextChange(parseResult.value);
    }
  };

  const todayDate = getTodayDateString();

  return (
    <div className={`datetime-hybrid ${compact ? 'datetime-hybrid--compact' : ''}`}>
      <div className="field-group">
        <label htmlFor={dateInputId} className="field-label">
          예정 일자 <span className="field-hint">(선택 또는 직접 입력 · 미래 날짜 가능)</span>
        </label>
        <div className={`hybrid-control ${dateError ? 'hybrid-control--error' : ''}`}>
          <input
            id={dateInputId}
            type="text"
            className="hybrid-text-input"
            value={dateText}
            onChange={(e) => onDateTextChange(e.target.value)}
            onBlur={handleDateBlur}
            placeholder="YYYY-MM-DD 또는 20261225"
            aria-invalid={Boolean(dateError)}
          />
          <button
            type="button"
            className="picker-trigger"
            onClick={() => openNativePicker(nativeDateRef.current)}
            title="달력에서 날짜 선택"
            aria-label="달력에서 날짜 선택"
          >
            <Calendar size={16} />
          </button>
          <input
            ref={nativeDateRef}
            type="date"
            className="native-picker-proxy"
            tabIndex={-1}
            aria-hidden="true"
            value={parsedDate.ok ? parsedDate.value : ''}
            onChange={(e) => {
              if (e.target.value) onDateTextChange(e.target.value);
            }}
          />
        </div>
        {dateError && <p className="field-error">{dateError}</p>}
        <div className="preset-row" role="group" aria-label="빠른 날짜 선택">
          {DATE_PRESETS.map((preset) => {
            const targetDate = addDaysToDateString(todayDate, preset.offset);
            const isActive = parsedDate.ok && parsedDate.value === targetDate;
            return (
              <button
                key={preset.label}
                type="button"
                className={`preset-chip ${isActive ? 'preset-chip--active' : ''}`}
                onClick={() => onDateTextChange(targetDate)}
              >
                {preset.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="field-group">
        <label htmlFor={timeInputId} className="field-label">
          예정 시간 <span className="field-hint">(선택 또는 직접 입력 · 비우면 종일)</span>
        </label>
        <div className={`hybrid-control ${timeError ? 'hybrid-control--error' : ''}`}>
          <input
            id={timeInputId}
            type="text"
            className="hybrid-text-input"
            value={timeText}
            onChange={(e) => onTimeTextChange(e.target.value)}
            onBlur={handleTimeBlur}
            placeholder="예: 14:30, 1430, 오후 2:30"
            aria-invalid={Boolean(timeError)}
          />
          <button
            type="button"
            className="picker-trigger"
            onClick={() => openNativePicker(nativeTimeRef.current)}
            title="시간 선택기 열기"
            aria-label="시간 선택기 열기"
          >
            <Clock size={16} />
          </button>
          <input
            ref={nativeTimeRef}
            type="time"
            className="native-picker-proxy"
            tabIndex={-1}
            aria-hidden="true"
            value={parsedTime.ok ? parsedTime.value : ''}
            onChange={(e) => onTimeTextChange(e.target.value)}
          />
        </div>
        {timeError && <p className="field-error">{timeError}</p>}
        <div className="preset-row" role="group" aria-label="빠른 시간 선택">
          {TIME_PRESETS.map((preset) => {
            const active = parsedTime.ok && parsedTime.value === preset.value;
            return (
              <button
                key={preset.label}
                type="button"
                className={`preset-chip ${active ? 'preset-chip--active' : ''}`}
                onClick={() => onTimeTextChange(preset.value)}
              >
                {preset.label}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
