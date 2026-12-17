import { studentMode } from './services/dataService';
import { Navigate, HashRouter as Router, Route, Routes } from 'react-router-dom';
import AppLayout from './components/layout/AppLayout';
import { AuthProvider } from './hooks/useAuth';
import AdminConsole from './pages/AdminConsole';
import AuthPage from './pages/AuthPage';
import CreatePost from './pages/CreatePost';
import Dashboard from './pages/Dashboard';
import Home from './pages/Home';
import PostDetail from './pages/PostDetail';
import Profile from './pages/Profile';
import AdminRoute from './routes/AdminRoute';
import GuestRoute from './routes/GuestRoute';
import ProtectedRoute from './routes/ProtectedRoute';

export default function App() {
  return (
    <AuthProvider>
      <Router>
        <Routes>
          <Route element={<AppLayout />}>
            <Route path="/" element={<Home />} />
            <Route
              path="/auth"
              element={(
                <GuestRoute>
                  <AuthPage />
                </GuestRoute>
              )}
            />
            <Route path="/post/:id" element={<PostDetail />} />
            {studentMode ? <Route path="*" element={<Navigate to="/" replace />} /> : <>
            <Route path="/profile/:uid" element={<Profile />} />
            <Route
              path="/create"
              element={(
                <ProtectedRoute>
                  <CreatePost />
                </ProtectedRoute>
              )}
            />
            <Route
              path="/edit/:id"
              element={(
                <ProtectedRoute>
                  <CreatePost />
                </ProtectedRoute>
              )}
            />
            <Route
              path="/dashboard"
              element={(
                <ProtectedRoute>
                  <Dashboard />
                </ProtectedRoute>
              )}
            />
            <Route
              path="/admin"
              element={(
                <AdminRoute>
                  <AdminConsole />
                </AdminRoute>
              )}
            />
            </>}
          </Route>
        </Routes>
      </Router>
    </AuthProvider>
  );
}
