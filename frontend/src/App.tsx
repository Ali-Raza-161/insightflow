import { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'sonner';
import { AppLayout } from '@/layouts/AppLayout';
import { ProtectedRoute } from '@/components/ProtectedRoute';
import { LoginPage } from '@/pages/auth/LoginPage';
import { RegisterPage } from '@/pages/auth/RegisterPage';
import { ForgotPasswordPage } from '@/pages/auth/ForgotPasswordPage';
import { ResetPasswordPage } from '@/pages/auth/ResetPasswordPage';
import { DashboardPage } from '@/pages/DashboardPage';
import { SalesAnalyticsPage } from '@/pages/analytics/SalesAnalyticsPage';
import { RevenueAnalyticsPage } from '@/pages/analytics/RevenueAnalyticsPage';
import { CustomerAnalyticsPage } from '@/pages/analytics/CustomerAnalyticsPage';
import { ProductAnalyticsPage } from '@/pages/analytics/ProductAnalyticsPage';
import { ProfitLossPage } from '@/pages/analytics/ProfitLossPage';
import { MarketingAnalyticsPage } from '@/pages/analytics/MarketingAnalyticsPage';
import { ImportPage } from '@/pages/ImportPage';
import { AIInsightsPage } from '@/pages/AIInsightsPage';
import { AIChatPage } from '@/pages/AIChatPage';
import { ReportsPage } from '@/pages/ReportsPage';
import { AdminPage } from '@/pages/AdminPage';
import { SettingsPage } from '@/pages/SettingsPage';
import { useUIStore } from '@/store/uiStore';
import { useAuthStore } from '@/store/authStore';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

function ThemeBoot() {
  const theme = useUIStore((s) => s.theme);
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [theme]);
  return null;
}

function AuthBoot() {
  const fetchMe = useAuthStore((s) => s.fetchMe);
  const token = useAuthStore((s) => s.token);
  useEffect(() => {
    if (token) fetchMe();
  }, [token, fetchMe]);
  return null;
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <ThemeBoot />
        <AuthBoot />
        <Toaster position="top-right" richColors closeButton />
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />

          <Route element={<ProtectedRoute />}>
            <Route element={<AppLayout />}>
              <Route index element={<DashboardPage />} />
              <Route path="analytics/sales" element={<SalesAnalyticsPage />} />
              <Route path="analytics/revenue" element={<RevenueAnalyticsPage />} />
              <Route path="analytics/customers" element={<CustomerAnalyticsPage />} />
              <Route path="analytics/products" element={<ProductAnalyticsPage />} />
              <Route path="analytics/profit-loss" element={<ProfitLossPage />} />
              <Route path="analytics/marketing" element={<MarketingAnalyticsPage />} />
              <Route path="import" element={<ImportPage />} />
              <Route path="ai/insights" element={<AIInsightsPage />} />
              <Route path="ai/chat" element={<AIChatPage />} />
              <Route path="reports" element={<ReportsPage />} />
              <Route path="settings" element={<SettingsPage />} />
              <Route element={<ProtectedRoute roles={['admin']} />}>
                <Route path="admin" element={<AdminPage />} />
              </Route>
            </Route>
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  );
}
