import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  CalendarPlus,
  Check,
  Copy,
  Edit3,
  Globe,
  Sparkles,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import type { EventResponse, TimefulEvent } from '../types/event';
import { deleteResponse, saveResponse, subscribeEvent } from '../lib/eventsStore';
import {
  buildGoogleCalendarUrl,
  formatDateHeader,
  formatSlotTime,
  formatTimezoneLabel,
  generateTimeRows,
  getLocalTimezone,
  getTimezoneList,
  getTimezoneOffsetMinutes,
  makeSlotKey,
} from '../lib/timeUtils';
import { useAuth } from '../context/AuthContext';

export function EventPage() {
  const { eventId = '' } = useParams();
  const { user } = useAuth();

  const [event, setEvent] = useState<TimefulEvent | null>(null);
  const [responses, setResponses] = useState<EventResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [source, setSource] = useState<'firestore' | 'local'>('firestore');

  // View controls
  const [viewTimezone, setViewTimezone] = useState(getLocalTimezone());
  const [showBestTimes, setShowBestTimes] = useState(false);
  const [hoveredSlot, setHoveredSlot] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Editing availability state
  const [isEditing, setIsEditing] = useState(false);
  const [editingResponseId, setEditingResponseId] = useState<string | null>(null);
  const [guestName, setGuestName] = useState('');
  const [draftSlots, setDraftSlots] = useState<Set<string>>(new Set());
  const [dragAction, setDragAction] = useState<'add' | 'remove' | null>(null);
  const [saving, setSaving] = useState(false);

  const timezones = useMemo(() => getTimezoneList(), []);

  useEffect(() => {
    setLoading(true);
    const unsub = subscribeEvent(eventId, {
      onEvent: (ev, src) => {
        setEvent(ev);
        setSource(src);
        setLoading(false);
      },
      onResponses: (resps) => {
        setResponses(resps);
      },
    });
    return unsub;
  }, [eventId]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((prev) => (prev === msg ? null : prev)), 2600);
  };

  // Compute time rows in event base timezone (spanning all per-day custom ranges if set)
  const timeRows = useMemo(() => {
    if (!event || event.mode !== 'datetime') return [];
    let minStart = event.startHour;
    let maxEnd = event.endHour;
    if (event.customDayTimes) {
      for (const d of event.dates) {
        const range = event.customDayTimes[d];
        if (range) {
          if (range.startHour < minStart) minStart = range.startHour;
          if (range.endHour > maxEnd) maxEnd = range.endHour;
        }
      }
    }
    return generateTimeRows(minStart, maxEnd, event.incrementMinutes);
  }, [event]);

  // Offset difference in minutes between viewer's selected timezone and event's base timezone
  const tzDiffMinutes = useMemo(() => {
    if (!event) return 0;
    const eventOffset = getTimezoneOffsetMinutes(event.timezone);
    const viewOffset = getTimezoneOffsetMinutes(viewTimezone);
    return viewOffset - eventOffset;
  }, [event, viewTimezone]);

  // Heatmap counts per slot key
  const { slotCounts, maxCount, bestSlotKey } = useMemo(() => {
    const counts: Record<string, string[]> = {};
    for (const r of responses) {
      for (const s of r.slots) {
        if (!counts[s]) counts[s] = [];
        counts[s].push(r.id);
      }
    }
    let max = 0;
    let best: string | null = null;
    for (const [k, list] of Object.entries(counts)) {
      if (list.length > max) {
        max = list.length;
        best = k;
      }
    }
    return { slotCounts: counts, maxCount: max, bestSlotKey: best };
  }, [responses]);

  const startEditingNew = () => {
    setEditingResponseId(`guest-${Date.now().toString(36)}`);
    setGuestName(user?.displayName || '');
    setDraftSlots(new Set());
    setIsEditing(true);
  };

  const startEditingExisting = (resp: EventResponse) => {
    setEditingResponseId(resp.id);
    setGuestName(resp.name);
    setDraftSlots(new Set(resp.slots));
    setIsEditing(true);
  };

  const toggleDraftSlot = (slotKey: string, action?: 'add' | 'remove') => {
    setDraftSlots((prev) => {
      const next = new Set(prev);
      const shouldAdd = action ? action === 'add' : !next.has(slotKey);
      if (shouldAdd) next.add(slotKey);
      else next.delete(slotKey);
      return next;
    });
  };

  const handleCellMouseDown = (slotKey: string) => {
    if (!isEditing) return;
    const action = draftSlots.has(slotKey) ? 'remove' : 'add';
    setDragAction(action);
    toggleDraftSlot(slotKey, action);
  };

  const handleCellMouseEnter = (slotKey: string) => {
    setHoveredSlot(slotKey);
    if (isEditing && dragAction) {
      toggleDraftSlot(slotKey, dragAction);
    }
  };

  const handleSaveAvailability = async () => {
    if (!event) return;
    const trimmed = guestName.trim();
    if (!trimmed) {
      showToast('Please enter your name first');
      return;
    }

    setSaving(true);
    try {
      const id = editingResponseId || `guest-${Date.now().toString(36)}`;
      const slotsArr = Array.from(draftSlots);
      await saveResponse(event.id, {
        id,
        name: trimmed,
        userId: user?.uid || null,
        slots: slotsArr,
      });

      // Optimistically update local state for demo / local fallback
      setResponses((prev) => {
        const others = prev.filter((r) => r.id !== id);
        return [...others, { id, name: trimmed, userId: user?.uid || null, slots: slotsArr, updatedAt: Date.now() }];
      });

      setIsEditing(false);
      showToast('Availability saved!');
    } catch (err) {
      console.error(err);
      showToast('Failed to save availability');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteResponse = async (respId: string) => {
    if (!event) return;
    await deleteResponse(event.id, respId);
    setResponses((prev) => prev.filter((r) => r.id !== respId));
    showToast('Response removed');
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      showToast('Event link copied to clipboard!');
    } catch {
      showToast('Copy failed — copy the URL from your address bar');
    }
  };

  const handleScheduleBestTime = () => {
    if (!event) return;
    let dateStr = event.dates[0];
    let startMinutes = event.startHour * 60;
    if (bestSlotKey && bestSlotKey.includes('|')) {
      const [d, hm] = bestSlotKey.split('|');
      const [h, m] = hm.split(':').map(Number);
      dateStr = d;
      startMinutes = h * 60 + m;
    } else if (bestSlotKey) {
      dateStr = bestSlotKey;
    }

    const url = buildGoogleCalendarUrl({
      title: event.name,
      dateStr,
      startMinutes,
      durationMinutes: Math.max(event.incrementMinutes, 30),
      details: `Scheduled with Timeful: ${window.location.href}`,
    });
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const getHeatmapColor = (count: number, total: number) => {
    if (count === 0 || total === 0) return '#ffffff';
    const ratio = count / total;
    if (ratio <= 0.25) return '#d1fae5';
    if (ratio <= 0.5) return '#86efac';
    if (ratio <= 0.75) return '#36b465';
    return '#00994c';
  };

  if (loading) {
    return (
      <div className="container event-page" style={{ textAlign: 'center', paddingTop: 80 }}>
        <p style={{ color: 'var(--text-secondary)' }}>Loading event...</p>
      </div>
    );
  }

  if (!event) {
    return (
      <div className="container event-page" style={{ textAlign: 'center', paddingTop: 80 }}>
        <h1 style={{ marginBottom: 12 }}>Event not found</h1>
        <p style={{ color: 'var(--text-secondary)', marginBottom: 24 }}>
          This event link may be invalid or no longer available.
        </p>
        <Link to="/" className="btn btn-primary">
          Back to Home
        </Link>
      </div>
    );
  }

  const hoveredAvailableIds = hoveredSlot ? new Set(slotCounts[hoveredSlot] || []) : null;

  return (
    <main
      className="container event-page"
      onMouseUp={() => setDragAction(null)}
      onMouseLeave={() => setDragAction(null)}
    >
      {/* Header */}
      <div className="event-header">
        <div>
          <h1 className="event-title">{event.name}</h1>
          <div className="event-meta">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <Users size={15} />
              {responses.length} {responses.length === 1 ? 'response' : 'responses'}
            </span>
            <span>•</span>
            <span>{event.dates.length} dates</span>
            {event.id === 'demo' && (
              <span
                style={{
                  background: 'var(--brand-50)',
                  color: 'var(--brand-700)',
                  padding: '2px 10px',
                  borderRadius: 'var(--radius-full)',
                  fontWeight: 600,
                  fontSize: '0.78rem',
                }}
              >
                Interactive Demo
              </span>
            )}
            {source === 'firestore' && event.id !== 'demo' && (
              <span
                style={{
                  background: 'var(--brand-50)',
                  color: 'var(--brand-700)',
                  padding: '2px 10px',
                  borderRadius: 'var(--radius-full)',
                  fontWeight: 600,
                  fontSize: '0.78rem',
                }}
              >
                Live Sync
              </span>
            )}
          </div>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          <button type="button" className="btn btn-secondary btn-sm" onClick={handleCopyLink} id="copy-link-btn">
            <Copy size={15} />
            <span>Copy link</span>
          </button>

          {!isEditing && (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={startEditingNew}
              id="add-availability-btn"
            >
              <UserPlus size={15} />
              <span>Add availability</span>
            </button>
          )}

          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={handleScheduleBestTime}
            id="schedule-gcal-btn"
          >
            <CalendarPlus size={15} color="var(--brand-500)" />
            <span>Schedule event</span>
          </button>
        </div>
      </div>

      {/* Main 2-column layout */}
      <div className="event-layout">
        {/* Left: Grid Card */}
        <div className="card">
          {/* Edit Mode Banner */}
          {isEditing ? (
            <div
              style={{
                background: 'var(--brand-50)',
                border: '1px solid var(--brand-200)',
                borderRadius: 'var(--radius-md)',
                padding: 14,
                marginBottom: 16,
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, flex: '1 1 220px' }}>
                <input
                  type="text"
                  className="form-input"
                  placeholder="Enter your name..."
                  value={guestName}
                  onChange={(e) => setGuestName(e.target.value)}
                  style={{ maxWidth: 240, padding: '8px 12px' }}
                  id="guest-name-input"
                  autoFocus
                />
                <span style={{ fontSize: '0.82rem', color: 'var(--brand-700)' }}>
                  Click or drag slots below
                </span>
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => setDraftSlots(new Set())}
                >
                  Clear
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setIsEditing(false)}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={handleSaveAvailability}
                  disabled={saving}
                  id="save-availability-btn"
                >
                  <Check size={15} />
                  <span>{saving ? 'Saving...' : 'Save'}</span>
                </button>
              </div>
            </div>
          ) : (
            /* View Mode Toolbar */
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
                marginBottom: 16,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Globe size={15} color="var(--text-muted)" />
                <select
                  className="form-select"
                  value={viewTimezone}
                  onChange={(e) => setViewTimezone(e.target.value)}
                  style={{ width: 'auto', padding: '6px 10px', fontSize: '0.85rem' }}
                  id="event-timezone-select"
                >
                  {timezones.map((tz) => (
                    <option key={tz} value={tz}>
                      {formatTimezoneLabel(tz)}
                    </option>
                  ))}
                </select>
              </div>

              <label
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 8,
                  fontSize: '0.875rem',
                  fontWeight: 600,
                  color: 'var(--text-primary)',
                  cursor: 'pointer',
                  userSelect: 'none',
                }}
              >
                <input
                  type="checkbox"
                  checked={showBestTimes}
                  onChange={(e) => setShowBestTimes(e.target.checked)}
                  style={{ accentColor: 'var(--brand-500)', width: 16, height: 16 }}
                  id="show-best-times-toggle"
                />
                <Sparkles size={15} color="var(--brand-500)" />
                <span>Show best times</span>
              </label>
            </div>
          )}

          {/* Grid Body */}
          {event.mode === 'datetime' ? (
            <div className="grid-scroll">
              <div
                className="avail-grid"
                style={{
                  gridTemplateColumns: `64px repeat(${event.dates.length}, minmax(74px, 1fr))`,
                }}
                onMouseLeave={() => setHoveredSlot(null)}
              >
                {/* Header Row */}
                <div className="avail-col-header" />
                {event.dates.map((dateStr) => {
                  const { weekday, monthDay } = formatDateHeader(dateStr);
                  return (
                    <div key={dateStr} className="avail-col-header">
                      <div className="avail-col-weekday">{weekday}</div>
                      <div className="avail-col-date">{monthDay}</div>
                    </div>
                  );
                })}

                {/* Time Rows */}
                {timeRows.map((baseMinutes) => {
                  const displayMinutes = baseMinutes + tzDiffMinutes;
                  const isHourStart = baseMinutes % 60 === 0;
                  return (
                    <div key={baseMinutes} style={{ display: 'contents' }}>
                      <div className="avail-time-label">
                        {isHourStart ? formatSlotTime(displayMinutes) : ''}
                      </div>
                      {event.dates.map((dateStr) => {
                        const dayRange = event.customDayTimes?.[dateStr] || {
                          startHour: event.startHour,
                          endHour: event.endHour,
                        };
                        const isOutOfRange =
                          baseMinutes < dayRange.startHour * 60 ||
                          baseMinutes >= dayRange.endHour * 60;

                        const slotKey = makeSlotKey(dateStr, baseMinutes);

                        if (isOutOfRange) {
                          return (
                            <div
                              key={slotKey}
                              className={`avail-cell ${isHourStart ? 'hour-start' : ''}`}
                              style={{
                                backgroundColor: '#f3f4f6',
                                cursor: 'not-allowed',
                                opacity: 0.6,
                              }}
                              title="Outside this day's time range"
                            />
                          );
                        }

                        const count = slotCounts[slotKey]?.length || 0;
                        const isBest = !isEditing && showBestTimes && maxCount > 0 && count === maxCount;
                        const isSelectedDraft = isEditing && draftSlots.has(slotKey);

                        const bg = isEditing
                          ? isSelectedDraft
                            ? '#00994c'
                            : '#ffffff'
                          : getHeatmapColor(count, responses.length);

                        return (
                          <div
                            key={slotKey}
                            className={`avail-cell ${isHourStart ? 'hour-start' : ''} ${
                              isBest ? 'best-slot' : ''
                            }`}
                            style={{ backgroundColor: bg }}
                            onMouseDown={() => handleCellMouseDown(slotKey)}
                            onMouseEnter={() => handleCellMouseEnter(slotKey)}
                            title={
                              isEditing
                                ? `${dateStr} ${formatSlotTime(displayMinutes)}`
                                : `${count}/${responses.length} available`
                            }
                          />
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            /* Dates-only mode */
            <div className="dates-only-grid" onMouseLeave={() => setHoveredSlot(null)}>
              {event.dates.map((dateStr) => {
                const { weekday, monthDay } = formatDateHeader(dateStr);
                const count = slotCounts[dateStr]?.length || 0;
                const isBest = !isEditing && showBestTimes && maxCount > 0 && count === maxCount;
                const isSelectedDraft = isEditing && draftSlots.has(dateStr);
                const bg = isEditing
                  ? isSelectedDraft
                    ? '#00994c'
                    : '#ffffff'
                  : getHeatmapColor(count, responses.length);
                const isDark = isEditing ? isSelectedDraft : responses.length > 0 && count / responses.length > 0.5;

                return (
                  <div
                    key={dateStr}
                    className="date-only-tile"
                    style={{
                      backgroundColor: bg,
                      color: isDark ? '#ffffff' : 'var(--text-primary)',
                      borderColor: isBest ? '#00662a' : undefined,
                      boxShadow: isBest ? 'inset 0 0 0 2px #00662a' : undefined,
                    }}
                    onMouseDown={() => handleCellMouseDown(dateStr)}
                    onMouseEnter={() => handleCellMouseEnter(dateStr)}
                  >
                    <div style={{ fontSize: '0.78rem', opacity: 0.85, fontWeight: 600 }}>{weekday}</div>
                    <div style={{ fontSize: '1.05rem', fontWeight: 800, margin: '2px 0 6px' }}>{monthDay}</div>
                    {!isEditing && (
                      <div style={{ fontSize: '0.78rem', fontWeight: 600, opacity: 0.9 }}>
                        {count}/{responses.length} free
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* Legend */}
          {!isEditing && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'flex-end',
                gap: 6,
                marginTop: 14,
                fontSize: '0.78rem',
                color: 'var(--text-muted)',
              }}
            >
              <span>0/{responses.length}</span>
              {['#ffffff', '#d1fae5', '#86efac', '#36b465', '#00994c'].map((c) => (
                <span
                  key={c}
                  style={{
                    width: 16,
                    height: 12,
                    borderRadius: 3,
                    background: c,
                    border: '1px solid var(--border-light)',
                  }}
                />
              ))}
              <span>{responses.length}/{responses.length}</span>
            </div>
          )}
        </div>

        {/* Right: Responses Sidebar */}
        <aside className="card">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
            <h2 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 700 }}>
              Responses ({responses.length})
            </h2>
            {!isEditing && (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={startEditingNew}
                style={{ color: 'var(--brand-600)' }}
              >
                + Add
              </button>
            )}
          </div>

          {hoveredSlot && !isEditing && (
            <div
              style={{
                fontSize: '0.82rem',
                background: 'var(--brand-50)',
                color: 'var(--brand-700)',
                padding: '8px 10px',
                borderRadius: 'var(--radius-sm)',
                marginBottom: 12,
                fontWeight: 600,
              }}
            >
              {hoveredAvailableIds?.size || 0} of {responses.length} available for this slot
            </div>
          )}

          {responses.length === 0 ? (
            <p style={{ fontSize: '0.9rem', color: 'var(--text-muted)', margin: '8px 0 16px' }}>
              No responses yet. Click &ldquo;Add availability&rdquo; to mark your free times!
            </p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              {responses.map((resp) => {
                const isAvail = hoveredAvailableIds ? hoveredAvailableIds.has(resp.id) : true;
                return (
                  <div
                    key={resp.id}
                    className="respondent-item"
                    style={{ opacity: hoveredAvailableIds && !isAvail ? 0.45 : 1 }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                      <span className={`respondent-dot ${!isAvail ? 'unavailable' : ''}`} />
                      <span
                        style={{
                          fontWeight: 500,
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {resp.name}
                      </span>
                    </div>

                    {!isEditing && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          style={{ padding: 4 }}
                          title={`Edit ${resp.name}'s availability`}
                          onClick={() => startEditingExisting(resp)}
                        >
                          <Edit3 size={14} />
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          style={{ padding: 4, color: 'var(--text-muted)' }}
                          title="Remove response"
                          onClick={() => handleDeleteResponse(resp.id)}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </aside>
      </div>

      {toast && <div className="toast">{toast}</div>}
    </main>
  );
}
