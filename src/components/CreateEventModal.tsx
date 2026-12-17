import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp, X } from 'lucide-react';
import type { EventMode } from '../types/event';
import {
  formatDateHeader,
  formatTime12h,
  formatTimezoneLabel,
  getLocalTimezone,
  getTimezoneList,
  toDateString,
} from '../lib/timeUtils';
import { createEvent } from '../lib/eventsStore';
import { useAuth } from '../context/AuthContext';

interface CreateEventModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const HOURS = Array.from({ length: 25 }, (_, i) => i);

export function CreateEventModal({ isOpen, onClose }: CreateEventModalProps) {
  const navigate = useNavigate();
  const { user } = useAuth();

  const [name, setName] = useState('');
  const [mode, setMode] = useState<EventMode>('datetime');
  const [startHour, setStartHour] = useState(9);
  const [endHour, setEndHour] = useState(17);
  const [incrementMinutes, setIncrementMinutes] = useState<15 | 30 | 60>(30);
  const [timezone, setTimezone] = useState(getLocalTimezone());
  const [selectedDates, setSelectedDates] = useState<Set<string>>(() => {
    const today = new Date();
    const initial = new Set<string>();
    for (let i = 1; i <= 3; i++) {
      const d = new Date(today);
      d.setDate(today.getDate() + i);
      initial.add(toDateString(d));
    }
    return initial;
  });

  const [viewMonth, setViewMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });

  const [dragMode, setDragMode] = useState<'add' | 'remove' | null>(null);
  const [useCustomDayTimes, setUseCustomDayTimes] = useState(false);
  const [customDayTimes, setCustomDayTimes] = useState<
    Record<string, { startHour: number; endHour: number }>
  >({});
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const sortedSelectedDates = useMemo(() => Array.from(selectedDates).sort(), [selectedDates]);

  const timezones = useMemo(() => getTimezoneList(), []);
  const todayStr = toDateString(new Date());

  const calendarDays = useMemo(() => {
    const year = viewMonth.getFullYear();
    const month = viewMonth.getMonth();
    const firstDayOfWeek = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const daysInPrevMonth = new Date(year, month, 0).getDate();

    const cells: Array<{ dateStr: string; day: number; isCurrentMonth: boolean }> = [];

    for (let i = firstDayOfWeek - 1; i >= 0; i--) {
      const d = new Date(year, month - 1, daysInPrevMonth - i);
      cells.push({ dateStr: toDateString(d), day: d.getDate(), isCurrentMonth: false });
    }
    for (let day = 1; day <= daysInMonth; day++) {
      const d = new Date(year, month, day);
      cells.push({ dateStr: toDateString(d), day, isCurrentMonth: true });
    }
    while (cells.length < 42) {
      const nextDay = cells.length - (firstDayOfWeek + daysInMonth) + 1;
      const d = new Date(year, month + 1, nextDay);
      cells.push({ dateStr: toDateString(d), day: d.getDate(), isCurrentMonth: false });
    }
    return cells;
  }, [viewMonth]);

  if (!isOpen) return null;

  const toggleDate = (dateStr: string, forceMode?: 'add' | 'remove') => {
    setSelectedDates((prev) => {
      const next = new Set(prev);
      const shouldAdd = forceMode ? forceMode === 'add' : !next.has(dateStr);
      if (shouldAdd) next.add(dateStr);
      else next.delete(dateStr);
      return next;
    });
  };

  const handleDayPointerDown = (dateStr: string) => {
    const modeToUse = selectedDates.has(dateStr) ? 'remove' : 'add';
    setDragMode(modeToUse);
    toggleDate(dateStr, modeToUse);
  };

  const handleDayPointerEnter = (dateStr: string) => {
    if (dragMode) {
      toggleDate(dateStr, dragMode);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const trimmed = name.trim();
    if (!trimmed) {
      setError('Please enter an event name.');
      return;
    }
    if (selectedDates.size === 0) {
      setError('Please select at least one date on the calendar.');
      return;
    }
    if (mode === 'datetime') {
      if (useCustomDayTimes) {
        for (const d of sortedSelectedDates) {
          const range = customDayTimes[d] || { startHour, endHour };
          if (range.startHour >= range.endHour) {
            const { weekday, monthDay } = formatDateHeader(d);
            setError(`End time must be after start time for ${weekday}, ${monthDay}.`);
            return;
          }
        }
      } else if (startHour >= endHour) {
        setError('End time must be after start time.');
        return;
      }
    }

    const finalCustomDayTimes =
      mode === 'datetime' && useCustomDayTimes
        ? Object.fromEntries(
            sortedSelectedDates.map((d) => [d, customDayTimes[d] || { startHour, endHour }])
          )
        : undefined;

    setSubmitting(true);
    try {
      const { event } = await createEvent({
        name: trimmed,
        mode,
        dates: sortedSelectedDates,
        startHour,
        endHour,
        ...(finalCustomDayTimes ? { customDayTimes: finalCustomDayTimes } : {}),
        incrementMinutes,
        timezone,
        creatorId: user?.uid || null,
        creatorName: user?.displayName || null,
      });
      onClose();
      setName('');
      navigate(`/e/${event.id}`);
    } catch (err) {
      console.error(err);
      setError('Failed to create event. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const monthLabel = new Intl.DateTimeFormat('en-US', {
    month: 'long',
    year: 'numeric',
  }).format(viewMonth);

  return (
    <div
      className="modal-backdrop"
      onMouseUp={() => setDragMode(null)}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-panel" role="dialog" aria-modal="true" aria-labelledby="create-event-title">
        <div className="modal-header">
          <h2 id="create-event-title">New event</h2>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={onClose}
            aria-label="Close modal"
            id="modal-close-btn"
          >
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label" htmlFor="event-name-input">
              Event name
            </label>
            <input
              id="event-name-input"
              type="text"
              className="form-input"
              placeholder="Name your event..."
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoFocus
            />
          </div>

          <div className="form-group">
            <div className="segmented-control">
              <button
                type="button"
                className={`segmented-btn ${mode === 'datetime' ? 'active' : ''}`}
                onClick={() => setMode('datetime')}
                id="mode-datetime-btn"
              >
                Dates and times
              </button>
              <button
                type="button"
                className={`segmented-btn ${mode === 'dates_only' ? 'active' : ''}`}
                onClick={() => setMode('dates_only')}
                id="mode-dates-only-btn"
              >
                Dates only
              </button>
            </div>
          </div>

          {mode === 'datetime' && (
            <div className="form-group">
              <label className="form-label">What times might work?</label>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr auto 1fr', gap: 10, alignItems: 'center' }}>
                <select
                  className="form-select"
                  value={startHour}
                  onChange={(e) => setStartHour(Number(e.target.value))}
                  id="start-hour-select"
                >
                  {HOURS.slice(0, 24).map((h) => (
                    <option key={h} value={h}>
                      {formatTime12h(h, 0)}
                    </option>
                  ))}
                </select>
                <span style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>to</span>
                <select
                  className="form-select"
                  value={endHour}
                  onChange={(e) => setEndHour(Number(e.target.value))}
                  id="end-hour-select"
                >
                  {HOURS.slice(1).map((h) => (
                    <option key={h} value={h}>
                      {h === 24 ? '12 AM (next day)' : formatTime12h(h, 0)}
                    </option>
                  ))}
                </select>
              </div>

              <label
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 8,
                  marginTop: 10,
                  fontSize: '0.85rem',
                  fontWeight: 500,
                  color: 'var(--text-secondary)',
                  cursor: 'pointer',
                  userSelect: 'none',
                }}
              >
                <input
                  type="checkbox"
                  checked={useCustomDayTimes}
                  onChange={(e) => setUseCustomDayTimes(e.target.checked)}
                  style={{ accentColor: 'var(--brand-500)', width: 15, height: 15 }}
                  id="custom-day-times-checkbox"
                />
                <span>Set specific times per day</span>
              </label>

              {useCustomDayTimes && sortedSelectedDates.length > 0 && (
                <div
                  style={{
                    marginTop: 10,
                    padding: 12,
                    background: 'var(--bg-subtle)',
                    borderRadius: 'var(--radius-md)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 8,
                    maxHeight: 190,
                    overflowY: 'auto',
                  }}
                >
                  {sortedSelectedDates.map((dateStr) => {
                    const { weekday, monthDay } = formatDateHeader(dateStr);
                    const range = customDayTimes[dateStr] || { startHour, endHour };
                    return (
                      <div
                        key={dateStr}
                        style={{
                          display: 'grid',
                          gridTemplateColumns: '96px 1fr auto 1fr',
                          gap: 8,
                          alignItems: 'center',
                        }}
                      >
                        <span style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-primary)' }}>
                          {weekday}, {monthDay}
                        </span>
                        <select
                          className="form-select"
                          style={{ padding: '6px 8px', fontSize: '0.82rem' }}
                          value={range.startHour}
                          onChange={(e) =>
                            setCustomDayTimes((prev) => ({
                              ...prev,
                              [dateStr]: { ...range, startHour: Number(e.target.value) },
                            }))
                          }
                        >
                          {HOURS.slice(0, 24).map((h) => (
                            <option key={h} value={h}>
                              {formatTime12h(h, 0)}
                            </option>
                          ))}
                        </select>
                        <span style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>to</span>
                        <select
                          className="form-select"
                          style={{ padding: '6px 8px', fontSize: '0.82rem' }}
                          value={range.endHour}
                          onChange={(e) =>
                            setCustomDayTimes((prev) => ({
                              ...prev,
                              [dateStr]: { ...range, endHour: Number(e.target.value) },
                            }))
                          }
                        >
                          {HOURS.slice(1).map((h) => (
                            <option key={h} value={h}>
                              {h === 24 ? '12 AM (next day)' : formatTime12h(h, 0)}
                            </option>
                          ))}
                        </select>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          <div className="form-group">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
              <label className="form-label" style={{ marginBottom: 0 }}>
                What dates might work?
              </label>
              <span style={{ fontSize: '0.8rem', color: 'var(--brand-600)', fontWeight: 600 }}>
                {selectedDates.size} selected
              </span>
            </div>

            <div className="calendar-box" onMouseLeave={() => setDragMode(null)}>
              <div className="calendar-nav">
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() =>
                    setViewMonth(new Date(viewMonth.getFullYear(), viewMonth.getMonth() - 1, 1))
                  }
                >
                  <ChevronLeft size={16} />
                </button>
                <strong style={{ fontSize: '0.95rem' }}>{monthLabel}</strong>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() =>
                    setViewMonth(new Date(viewMonth.getFullYear(), viewMonth.getMonth() + 1, 1))
                  }
                >
                  <ChevronRight size={16} />
                </button>
              </div>

              <div className="calendar-grid">
                {WEEKDAYS.map((wd) => (
                  <div key={wd} className="calendar-weekday">
                    {wd}
                  </div>
                ))}
                {calendarDays.map((cell) => {
                  const isSelected = selectedDates.has(cell.dateStr);
                  const isToday = cell.dateStr === todayStr;
                  return (
                    <button
                      key={cell.dateStr}
                      type="button"
                      className={`calendar-day ${isSelected ? 'selected' : ''} ${
                        isToday ? 'today' : ''
                      } ${!cell.isCurrentMonth ? 'muted' : ''}`}
                      onMouseDown={() => handleDayPointerDown(cell.dateStr)}
                      onMouseEnter={() => handleDayPointerEnter(cell.dateStr)}
                    >
                      {cell.day}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="form-group">
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              style={{ paddingLeft: 0, color: 'var(--text-secondary)' }}
              onClick={() => setShowAdvanced((v) => !v)}
              id="advanced-options-toggle"
            >
              {showAdvanced ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
              <span>Advanced options</span>
            </button>

            {showAdvanced && (
              <div
                style={{
                  marginTop: 10,
                  padding: 14,
                  background: 'var(--bg-subtle)',
                  borderRadius: 'var(--radius-md)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 12,
                }}
              >
                {mode === 'datetime' && (
                  <div>
                    <label className="form-label" htmlFor="increment-select">
                      Time increment
                    </label>
                    <select
                      id="increment-select"
                      className="form-select"
                      value={incrementMinutes}
                      onChange={(e) => setIncrementMinutes(Number(e.target.value) as 15 | 30 | 60)}
                    >
                      <option value={15}>15 minutes</option>
                      <option value={30}>30 minutes</option>
                      <option value={60}>60 minutes</option>
                    </select>
                  </div>
                )}

                <div>
                  <label className="form-label" htmlFor="modal-timezone-select">
                    Timezone
                  </label>
                  <select
                    id="modal-timezone-select"
                    className="form-select"
                    value={timezone}
                    onChange={(e) => setTimezone(e.target.value)}
                  >
                    {timezones.map((tz) => (
                      <option key={tz} value={tz}>
                        {formatTimezoneLabel(tz)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}
          </div>

          {error && (
            <p style={{ color: 'var(--danger)', fontSize: '0.875rem', margin: '0 0 14px', fontWeight: 500 }}>
              {error}
            </p>
          )}

          <button
            type="submit"
            className="btn btn-primary btn-lg"
            style={{ width: '100%' }}
            disabled={submitting}
            id="submit-create-event-btn"
          >
            {submitting ? 'Creating event...' : 'Create event'}
          </button>
        </form>
      </div>
    </div>
  );
}
