import { lazy, Suspense } from 'react';
import { studentMode } from './services/dataService';
import { Navigate, HashRouter as Router, Route, Routes } from 'react-router-dom';
import AppLayout from './components/layout/AppLayout';
import { AuthProvider } from './hooks/useAuth';
import Home from './pages/Home';
import AdminRoute from './routes/AdminRoute';
import GuestRoute from './routes/GuestRoute';
import ProtectedRoute from './routes/ProtectedRoute';

const AdminConsole = lazy(() => import('./pages/AdminConsole'));
const AuthPage = lazy(() => import('./pages/AuthPage'));
const CreatePost = lazy(() => import('./pages/CreatePost'));
const Dashboard = lazy(() => import('./pages/Dashboard'));
const PostDetail = lazy(() => import('./pages/PostDetail'));
const Profile = lazy(() => import('./pages/Profile'));

export default function App() {
  return (
    <AuthProvider>
      <Router>
        <Suspense fallback={<p role="status" className="p-6 text-center">正在加载…</p>}>
          <Routes>
            <Route element={<AppLayout />}>
              <Route path="/" element={<Home />} />
              <Route path="/post/:id" element={<PostDetail />} />
              {studentMode ? <Route path="*" element={<Navigate to="/" replace />} /> : (
                <>
                  <Route path="/auth" element={<GuestRoute><AuthPage /></GuestRoute>} />
                  <Route path="/profile/:uid" element={<Profile />} />
                  <Route path="/create" element={<ProtectedRoute><CreatePost /></ProtectedRoute>} />
                  <Route path="/edit/:id" element={<ProtectedRoute><CreatePost /></ProtectedRoute>} />
                  <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
                  <Route path="/admin" element={<AdminRoute><AdminConsole /></AdminRoute>} />
                </>
              )}
            </Route>
          </Routes>
        </Suspense>
      </Router>
    </AuthProvider>
  );
}
