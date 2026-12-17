import { useState } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { Navbar } from './components/Navbar';
import { CreateEventModal } from './components/CreateEventModal';
import { HomePage } from './pages/HomePage';
import { EventPage } from './pages/EventPage';

export function App() {
  const [createOpen, setCreateOpen] = useState(false);

  return (
    <AuthProvider>
      <BrowserRouter>
        <Navbar onOpenCreate={() => setCreateOpen(true)} />
        <Routes>
          <Route path="/" element={<HomePage onOpenCreate={() => setCreateOpen(true)} />} />
          <Route path="/home" element={<HomePage onOpenCreate={() => setCreateOpen(true)} />} />
          <Route path="/e/:eventId" element={<EventPage />} />
        </Routes>
        <CreateEventModal isOpen={createOpen} onClose={() => setCreateOpen(false)} />
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
