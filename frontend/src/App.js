import React, { useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider, useAuth } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import Sidebar from './components/Sidebar';
import Navbar from './components/Navbar';
import Landing from './pages/Landing';
import Dashboard from './pages/Dashboard';
import InvoiceUpload from './pages/InvoiceUpload';
import InvoiceManagement from './pages/InvoiceManagement';
import ClientRisk from './pages/ClientRisk';
import FraudDetection from './pages/FraudDetection';
import Collections from './pages/Collections';
import Analytics from './pages/Analytics';
import Notifications from './pages/Notifications';

const AppLayout = ({ children }) => {
  const [collapsed, setCollapsed] = useState(false);
  const { token } = useAuth();

  if (!token) return children;

  return (
    <div className="min-h-screen bg-[#0F1117]">
      <Sidebar collapsed={collapsed} setCollapsed={setCollapsed} />
      <div className={`transition-all duration-300 ${collapsed ? 'ml-16' : 'ml-60'}`}>
        <Navbar />
        <main className="min-h-[calc(100vh-4rem)]">
          {children}
        </main>
      </div>
    </div>
  );
};

const AppRoutes = () => {
  const { token } = useAuth();

  return (
    <Routes>
      <Route path="/" element={token ? <Navigate to="/dashboard" replace /> : <Landing />} />
      <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
      <Route path="/upload" element={<ProtectedRoute><InvoiceUpload /></ProtectedRoute>} />
      <Route path="/invoices" element={<ProtectedRoute><InvoiceManagement /></ProtectedRoute>} />
      <Route path="/clients" element={<ProtectedRoute><ClientRisk /></ProtectedRoute>} />
      <Route path="/fraud" element={<ProtectedRoute><FraudDetection /></ProtectedRoute>} />
      <Route path="/collections" element={<ProtectedRoute><Collections /></ProtectedRoute>} />
      <Route path="/analytics" element={<ProtectedRoute><Analytics /></ProtectedRoute>} />
      <Route path="/notifications" element={<ProtectedRoute><Notifications /></ProtectedRoute>} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
};

const App = () => {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppLayout>
          <AppRoutes />
        </AppLayout>
        <Toaster
          position="top-right"
          toastOptions={{
            style: {
              background: '#1A1D27',
              color: '#F3F4F6',
              border: '1px solid #2A2D3A',
              borderRadius: '12px',
            },
            success: { iconTheme: { primary: '#22C55E', secondary: '#1A1D27' } },
            error: { iconTheme: { primary: '#EF4444', secondary: '#1A1D27' } },
          }}
        />
      </AuthProvider>
    </BrowserRouter>
  );
};

export default App;
