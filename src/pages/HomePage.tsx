import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Calendar,
  Check,
  Clock,
  Globe,
  Plus,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { getRecentEvents } from '../lib/eventsStore';

interface HomePageProps {
  onOpenCreate: () => void;
}

const FAQS = [
  {
    q: 'Does Timeful handle different timezones automatically?',
    a: 'Yes! Every event automatically converts to each participant’s local timezone, and anyone can switch timezones manually on the poll page.',
  },
  {
    q: 'Do participants need an account to respond?',
    a: 'No login is required. Anyone with your shareable link can enter their name, drag to paint their availability, and edit their response anytime.',
  },
  {
    q: 'How do I find the best meeting time?',
    a: 'The green availability heatmap gets darker where more people overlap. Toggle "Show best times" to instantly highlight the top overlapping slots, then click to schedule in Google Calendar.',
  },
  {
    q: 'Can I poll for dates only without specific times?',
    a: 'Yes! When creating an event, switch to "Dates only" mode for trips, offsites, or full-day events.',
  },
  {
    q: 'Is Timeful really free?',
    a: 'Yes — completely free to create unlimited events and collect responses from your whole team or friend group.',
  },
];

// Static preview heatmap data for the green showcase band
const PREVIEW_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
const PREVIEW_TIMES = ['9 AM', '10 AM', '11 AM', '12 PM', '1 PM', '2 PM', '3 PM'];
const PREVIEW_HEAT: number[][] = [
  [1, 2, 1, 0, 1],
  [2, 4, 2, 3, 1],
  [3, 4, 2, 3, 2],
  [1, 1, 0, 1, 1],
  [1, 3, 3, 2, 0],
  [2, 4, 4, 2, 1],
  [1, 2, 3, 1, 0],
];

export function HomePage({ onOpenCreate }: HomePageProps) {
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [showCalendarTip, setShowCalendarTip] = useState(false);
  const recentEvents = getRecentEvents();

  return (
    <main>
      {/* Hero */}
      <section className="hero">
        <div className="container">
          <div className="hero-badge">
            <Sparkles size={15} />
            <span>Free, fast, and mobile-friendly group scheduling</span>
          </div>

          <h1>Find a time to meet</h1>

          <p className="hero-subtitle">
            Coordinate group meetings without the back and forth. Works seamlessly across timezones
            and exports straight to your{' '}
            <span
              className="dotted-underline"
              onMouseEnter={() => setShowCalendarTip(true)}
              onMouseLeave={() => setShowCalendarTip(false)}
              style={{ position: 'relative' }}
            >
              calendar
              {showCalendarTip && (
                <span
                  style={{
                    position: 'absolute',
                    bottom: 'calc(100% + 8px)',
                    left: '50%',
                    transform: 'translateX(-50%)',
                    width: 260,
                    background: '#1f2421',
                    color: '#fff',
                    fontSize: '0.8rem',
                    fontWeight: 400,
                    padding: '10px 12px',
                    borderRadius: 10,
                    boxShadow: 'var(--shadow-md)',
                    zIndex: 20,
                    textAlign: 'left',
                    lineHeight: 1.45,
                  }}
                >
                  Once you find the best overlapping slot, schedule it in one click with Google Calendar.
                </span>
              )}
            </span>
            .
          </p>

          <div className="hero-cta-group">
            <div className="hero-cta-row">
              <button
                type="button"
                className="btn btn-primary btn-lg"
                onClick={onOpenCreate}
                id="hero-create-event-btn"
              >
                Create event
              </button>
              <Link to="/e/demo" className="btn btn-secondary btn-lg" id="hero-demo-btn">
                <span>Try live demo</span>
                <ArrowRight size={17} />
              </Link>
            </div>
            <span className="hero-caption">It&apos;s free! No login required.</span>
          </div>

          {recentEvents.length > 0 && (
            <div style={{ marginTop: 32 }}>
              <div style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-muted)', marginBottom: 8 }}>
                RECENTLY CREATED
              </div>
              <div style={{ display: 'flex', justifyContent: 'center', gap: 8, flexWrap: 'wrap' }}>
                {recentEvents.slice(0, 4).map((ev) => (
                  <Link
                    key={ev.id}
                    to={`/e/${ev.id}`}
                    className="btn btn-secondary btn-sm"
                    style={{ borderRadius: 'var(--radius-full)' }}
                  >
                    <Calendar size={14} color="var(--brand-500)" />
                    <span>{ev.name}</span>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Green Showcase Band */}
      <section className="green-band">
        <div className="container">
          <div className="preview-card">
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 12,
                marginBottom: 20,
                paddingBottom: 16,
                borderBottom: '1px solid var(--border-light)',
              }}
            >
              <div>
                <div style={{ fontWeight: 800, fontSize: '1.15rem' }}>Product Design Sync</div>
                <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)', display: 'flex', gap: 12, marginTop: 4 }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                    <Users size={14} /> 4 responses
                  </span>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                    <Globe size={14} /> Auto timezone
                  </span>
                </div>
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <Link to="/e/demo" className="btn btn-primary btn-sm">
                  Open interactive poll
                </Link>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '56px repeat(5, 1fr)', gap: 4 }}>
              <div />
              {PREVIEW_DAYS.map((day) => (
                <div
                  key={day}
                  style={{
                    textAlign: 'center',
                    fontSize: '0.8rem',
                    fontWeight: 700,
                    color: 'var(--text-secondary)',
                    paddingBottom: 6,
                  }}
                >
                  {day}
                </div>
              ))}

              {PREVIEW_TIMES.map((time, rIdx) => (
                <div key={time} style={{ display: 'contents' }}>
                  <div
                    style={{
                      fontSize: '0.75rem',
                      color: 'var(--text-muted)',
                      textAlign: 'right',
                      paddingRight: 8,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'flex-end',
                    }}
                  >
                    {time}
                  </div>
                  {PREVIEW_HEAT[rIdx].map((count, cIdx) => {
                    const bg =
                      count === 0
                        ? '#f8fafc'
                        : count === 1
                        ? '#d1fae5'
                        : count === 2
                        ? '#86efac'
                        : count === 3
                        ? '#36b465'
                        : '#00994c';
                    return (
                      <div
                        key={`${rIdx}-${cIdx}`}
                        title={`${count}/4 available`}
                        style={{
                          height: 30,
                          borderRadius: 6,
                          background: bg,
                          border: count === 4 ? '2px solid #00662a' : '1px solid rgba(0,0,0,0.04)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          color: count >= 3 ? '#fff' : 'var(--brand-700)',
                          fontSize: '0.72rem',
                          fontWeight: 700,
                        }}
                      >
                        {count === 4 ? <Check size={14} strokeWidth={3} /> : ''}
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="section" id="how-it-works">
        <div className="container">
          <h2 className="section-title">How it works</h2>
          <p className="section-subtitle">
            Go from &ldquo;when are you free?&rdquo; to a booked meeting in under a minute.
          </p>

          <div className="steps-grid">
            <div className="step-card">
              <div className="step-number">1</div>
              <h3>Create an event</h3>
              <p>
                Pick potential dates and a time window (or dates only). No account or setup needed.
              </p>
            </div>
            <div className="step-card">
              <div className="step-number">2</div>
              <h3>Share the link</h3>
              <p>
                Send your poll link to your group. Everyone drags to paint their available times in
                their own timezone.
              </p>
            </div>
            <div className="step-card">
              <div className="step-number">3</div>
              <h3>See the best time</h3>
              <p>
                Spot the darkest green overlap instantly, toggle &ldquo;Show best times&rdquo;, and
                schedule with one click.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="section" style={{ paddingTop: 16 }}>
        <div className="container">
          <h2 className="section-title">Frequently Asked Questions</h2>
          <p className="section-subtitle">Everything you need to know about scheduling with Timeful.</p>

          <div className="faq-list">
            {FAQS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={item.q} className={`faq-item ${isOpen ? 'open' : ''}`}>
                  <button
                    type="button"
                    className="faq-trigger"
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                  >
                    <span>{item.q}</span>
                    {isOpen ? (
                      <X size={18} color="var(--brand-500)" />
                    ) : (
                      <Plus size={18} color="var(--text-muted)" />
                    )}
                  </button>
                  {isOpen && <div className="faq-answer">{item.a}</div>}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="footer">
        <div className="container">
          <div className="footer-grid">
            <div>
              <div className="brand-logo" style={{ color: 'white', marginBottom: 10 }}>
                <span className="brand-icon" style={{ background: 'rgba(255,255,255,0.2)' }}>
                  <Clock size={18} />
                </span>
                <span>timeful</span>
              </div>
              <p style={{ margin: 0, maxWidth: 300, fontSize: '0.9rem', opacity: 0.88 }}>
                Find a time to meet without the back and forth. Powered by Firebase Firestore.
              </p>
            </div>

            <div style={{ display: 'flex', gap: 36, flexWrap: 'wrap' }}>
              <div>
                <div style={{ fontWeight: 700, marginBottom: 10 }}>Product</div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: '0.9rem' }}>
                  <button
                    type="button"
                    onClick={onOpenCreate}
                    style={{
                      background: 'none',
                      border: 'none',
                      color: 'inherit',
                      padding: 0,
                      textAlign: 'left',
                      cursor: 'pointer',
                    }}
                  >
                    Create event
                  </button>
                  <Link to="/e/demo">Live Demo</Link>
                </div>
              </div>
            </div>
          </div>

          <div className="footer-bottom">
            <span>© {new Date().getFullYear()} Timeful. Built with React &amp; Firebase.</span>
            <span>Free &amp; mobile-friendly group scheduling</span>
          </div>
        </div>
      </footer>
    </main>
  );
}
