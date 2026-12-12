import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MotionConfig } from "framer-motion";
import { useEffect } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { ToastViewport } from "./components/common/Toast";
import { WorkspaceLayout } from "./layouts/WorkspaceLayout";
import { AiAssistantPage } from "./pages/AiAssistantPage";
import { BillingPage } from "./pages/BillingPage";
import { DashboardPage } from "./pages/DashboardPage";
import { DiscussionsPage } from "./pages/DiscussionsPage";
import { DocumentsPage } from "./pages/DocumentsPage";
import { MyTasksPage } from "./pages/MyTasksPage";
import { NotificationsPage } from "./pages/NotificationsPage";
import { ProjectsPage } from "./pages/ProjectsPage";
import { SettingsPage } from "./pages/SettingsPage";
import { TeamPage } from "./pages/TeamPage";
import {
  ForgotPasswordPage,
  LoginPage,
  RegisterPage,
  ResetPasswordPage,
} from "./pages/auth/AuthPages";
import { HomePage } from "./pages/public/HomePage";
import {
  FeaturesPage,
  PricingPage,
  PrivacyPage,
  TermsPage,
} from "./pages/public/PublicSubpages";
import { refreshAccessToken } from "./services/api";
import { useAuthStore } from "./store/useAuthStore";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 10_000, retry: 1, refetchOnWindowFocus: false },
  },
});

function AuthLoadingScreen() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC]">
      <div className="flex flex-col items-center gap-3">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-[#6366F1] border-t-transparent" />
        <p className="text-xs font-medium text-slate-500">Loading TeamMind...</p>
      </div>
    </div>
  );
}

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const user = useAuthStore((s) => s.user);
  const authBootstrapped = useAuthStore((s) => s.authBootstrapped);

  if (!authBootstrapped) {
    return <AuthLoadingScreen />;
  }
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  return <>{children}</>;
}

function GuestOnlyRoute({
  children,
  waitForBootstrap = true,
}: {
  children: React.ReactNode;
  waitForBootstrap?: boolean;
}) {
  const user = useAuthStore((s) => s.user);
  const authBootstrapped = useAuthStore((s) => s.authBootstrapped);

  if (waitForBootstrap && !authBootstrapped) {
    return <AuthLoadingScreen />;
  }
  if (user) {
    return <Navigate to="/app/dashboard" replace />;
  }
  return <>{children}</>;
}

export function App() {
  const setAuthBootstrapped = useAuthStore((s) => s.setAuthBootstrapped);

  useEffect(() => {
    refreshAccessToken().finally(() => setAuthBootstrapped(true));
  }, [setAuthBootstrapped]);

  return (
    <MotionConfig reducedMotion="user">
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
          <Routes>
            {/* Public Website Routes */}
            <Route
              path="/"
              element={
                <GuestOnlyRoute>
                  <HomePage />
                </GuestOnlyRoute>
              }
            />
            <Route path="/features" element={<FeaturesPage />} />
            <Route path="/pricing" element={<PricingPage />} />
            <Route path="/privacy" element={<PrivacyPage />} />
            <Route path="/terms" element={<TermsPage />} />

            {/* Auth Routes (redirect authenticated users to /app/dashboard) */}
            <Route
              path="/login"
              element={
                <GuestOnlyRoute>
                  <LoginPage />
                </GuestOnlyRoute>
              }
            />
            <Route
              path="/register"
              element={
                <GuestOnlyRoute>
                  <RegisterPage />
                </GuestOnlyRoute>
              }
            />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            <Route path="/reset-password" element={<ResetPasswordPage />} />

            {/* Private Authenticated Workspace Routes (/app/*) */}
            <Route
              path="/app"
              element={
                <ProtectedRoute>
                  <WorkspaceLayout />
                </ProtectedRoute>
              }
            >
              <Route index element={<Navigate to="/app/dashboard" replace />} />
              <Route path="dashboard" element={<DashboardPage />} />
              <Route path="tasks" element={<MyTasksPage />} />
              <Route path="projects" element={<ProjectsPage />} />
              <Route path="documents" element={<DocumentsPage />} />
              <Route path="discussions" element={<DiscussionsPage />} />
              <Route path="ai" element={<AiAssistantPage />} />
              <Route path="team" element={<TeamPage />} />
              <Route path="notifications" element={<NotificationsPage />} />
              <Route path="settings" element={<SettingsPage />} />
              <Route path="billing" element={<BillingPage />} />
            </Route>

            {/* Fallback */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
          <ToastViewport />
        </BrowserRouter>
      </QueryClientProvider>
    </MotionConfig>
  );
}

export default App;
