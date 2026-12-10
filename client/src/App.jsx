import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useApp } from './state/AppState';
import Layout from './components/Layout';
import { Spinner } from './components/ui';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Subjects from './pages/Subjects';
import History from './pages/History';
import Search from './pages/Search';
import AiInsights from './pages/AiInsights';
import SyncCenter from './pages/SyncCenter';
import Settings from './pages/Settings';

function Booting() {
  return (
    <div className="grid min-h-dvh place-items-center">
      <div className="flex items-center gap-2.5">
        <Spinner size={20} />
        <p className="muted text-sm">Loading your attendance workspace…</p>
      </div>
    </div>
  );
}

function RequireAuth({ children }) {
  const { user, booting } = useApp();
  const location = useLocation();
  if (booting) return <Booting />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return children;
}

export default function App() {
  const { user, booting } = useApp();
  return (
    <Routes>
      <Route
        path="/login"
        element={booting ? <Booting /> : user ? <Navigate to="/" replace /> : <Login />}
      />
      <Route
        element={
          <RequireAuth>
            <Layout />
          </RequireAuth>
        }
      >
        <Route path="/" element={<Dashboard />} />
        <Route path="/subjects" element={<Subjects />} />
        <Route path="/history" element={<History />} />
        <Route path="/search" element={<Search />} />
        <Route path="/ai" element={<AiInsights />} />
        <Route path="/sync" element={<SyncCenter />} />
        <Route path="/settings" element={<Settings />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
