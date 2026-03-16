import { BrowserRouter, Routes, Route } from 'react-router-dom';
import MainLayout from './layout/MainLayout';
import Dashboard from './pages/Dashboard';
import Upload from './pages/Upload';
import Posts from './pages/Posts';
import Scheduler from './pages/Scheduler';
import Analytics from './pages/Analytics';
import ConnectedAccounts from './pages/ConnectedAccounts';
import Settings from './pages/Settings';
import Login from './pages/Login';
import Signup from './pages/Signup';
import LandingPage from './pages/LandingPage';
import { ToastProvider } from './context/ToastContext';
import { AuthProvider, ProtectedRoute } from './context/AuthContext';
import './context/ToastContext.css';

import About from './pages/About';
import Contact from './pages/Contact';
import PrivacyPolicy from './pages/PrivacyPolicy';
import TermsOfService from './pages/TermsOfService';
import YouTubeCallback from './pages/YouTubeCallback';
import InstagramCallback from './pages/InstagramCallback';
import FacebookCallback from './pages/FacebookCallback';

function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProviderWithRouter />
      </ToastProvider>
    </BrowserRouter>
  );
}

const AuthProviderWithRouter = () => {
  return (
    <AuthProvider>
      <AppRoutes />
    </AuthProvider>
  )
}

const AppRoutes = () => {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/login" element={<Login />} />
      <Route path="/signup" element={<Signup />} />
      <Route path="/about" element={<About />} />
      <Route path="/contact" element={<Contact />} />
      <Route path="/privacy" element={<PrivacyPolicy />} />
      <Route path="/terms" element={<TermsOfService />} />
      <Route path="/youtube-callback" element={<YouTubeCallback />} />
      {/* Alias so http://localhost:5176/api/auth/youtube/callback also works */}
      <Route path="/api/auth/youtube/callback" element={<YouTubeCallback />} />
      <Route path="/instagram-callback" element={<InstagramCallback />} />
      <Route path="/auth/facebook/callback" element={<FacebookCallback />} />

      <Route path="/dashboard" element={
        <ProtectedRoute>
          <MainLayout />
        </ProtectedRoute>
      }>
        <Route index element={<Dashboard />} />
        <Route path="upload" element={<Upload />} />
        <Route path="posts" element={<Posts />} />
        <Route path="scheduler" element={<Scheduler />} />
        <Route path="analytics" element={<Analytics />} />
        <Route path="accounts" element={<ConnectedAccounts />} />
        <Route path="settings" element={<Settings />} />
      </Route>
    </Routes>
  );
};

export default App;
