import { Link, useLocation } from 'react-router-dom';
import { Calendar, LogOut, Plus, User as UserIcon } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

interface NavbarProps {
  onOpenCreate: () => void;
  onOpenAuth: () => void;
}

export function Navbar({ onOpenCreate, onOpenAuth }: NavbarProps) {
  const { user, signOut } = useAuth();
  const location = useLocation();

  return (
    <header className="navbar">
      <div className="container navbar-inner">
        <Link to="/" className="brand-logo" id="nav-brand-logo">
          <span className="brand-icon">
            <Calendar size={18} strokeWidth={2.5} />
          </span>
          <span>timeful</span>
        </Link>

        <nav className="nav-links">
          {location.pathname === '/' && (
            <a href="#how-it-works" className="btn btn-ghost btn-sm nav-hide-mobile">
              How it works
            </a>
          )}
          <Link to="/e/demo" className="btn btn-ghost btn-sm nav-hide-mobile" id="nav-demo-link">
            Live Demo
          </Link>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={onOpenCreate}
            id="nav-create-event-btn"
          >
            <Plus size={16} />
            <span>Create event</span>
          </button>

          {user ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginLeft: 4 }}>
              <span
                style={{
                  fontSize: '0.85rem',
                  fontWeight: 600,
                  color: 'var(--text-secondary)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                }}
              >
                <UserIcon size={15} />
                {user.displayName || user.username}
              </span>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={signOut}
                title="登出"
                id="nav-signout-btn"
              >
                <LogOut size={15} />
              </button>
            </div>
          ) : (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={onOpenAuth}
              id="nav-signin-btn"
            >
              Sign in
            </button>
          )}
        </nav>
      </div>
    </header>
  );
}
