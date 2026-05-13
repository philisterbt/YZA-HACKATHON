import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import Sidebar from './components/Sidebar';
import Dashboard from './pages/Dashboard';
import VoiceChat from './pages/VoiceChat';
import BossVoiceChat from './pages/BossVoiceChat';
import Finance from './pages/Finance';

function App() {
  return (
    <Router>
      <div className="flex h-screen bg-slate-50">
        <Sidebar />
        <div className="flex-1 overflow-auto">
          <Routes>
            <Route path="/" element={<Navigate to="/admin" replace />} />
            <Route path="/admin" element={<Dashboard />} />
            <Route path="/finance" element={<Finance />} />
            <Route path="/voice" element={<VoiceChat />} />
            <Route path="/boss-voice" element={<BossVoiceChat />} />
          </Routes>
        </div>
      </div>
    </Router>
  );
}

export default App;
