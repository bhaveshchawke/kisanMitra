import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import Layout from './components/Layout';
import Login from './pages/Login';
import Overview from './pages/Overview';
import ExpertQueue from './pages/ExpertQueue';
import OutbreakHeatmap from './pages/OutbreakHeatmap';
import FarmersDirectory from './pages/FarmersDirectory';
import ExpensesKhata from './pages/ExpensesKhata';

function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#DCE0D5] text-sm font-medium text-[#132211]">
        Loading KrishiMitra...
      </div>
    );
  }
  return user ? children : <Navigate to="/login" replace />;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route
            path="/"
            element={
              <ProtectedRoute>
                <Layout />
              </ProtectedRoute>
            }
          >
            <Route index element={<Overview />} />
            <Route path="expert-queue" element={<ExpertQueue />} />
            <Route path="outbreak-map" element={<OutbreakHeatmap />} />
            <Route path="farmers" element={<FarmersDirectory />} />
            <Route path="khata" element={<ExpensesKhata />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
