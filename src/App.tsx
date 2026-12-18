import { useState } from 'react';
import { HashRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { Navbar } from './components/Navbar';
import { CreateEventModal } from './components/CreateEventModal';
import { AuthModal } from './components/AuthModal';
import { HomePage } from './pages/HomePage';
import { EventPage } from './pages/EventPage';

export function App() {
  const [createOpen, setCreateOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);

  return (
    <AuthProvider>
      <HashRouter>
        <Navbar
          onOpenCreate={() => setCreateOpen(true)}
          onOpenAuth={() => setAuthOpen(true)}
        />
        <Routes>
          <Route path="/" element={<HomePage onOpenCreate={() => setCreateOpen(true)} />} />
          <Route path="/home" element={<HomePage onOpenCreate={() => setCreateOpen(true)} />} />
          <Route path="/e/:eventId" element={<EventPage />} />
        </Routes>
        <CreateEventModal isOpen={createOpen} onClose={() => setCreateOpen(false)} />
        <AuthModal isOpen={authOpen} onClose={() => setAuthOpen(false)} />
      </HashRouter>
    </AuthProvider>
  );
}

export default App;
