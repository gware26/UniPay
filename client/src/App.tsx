import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import type { ReactElement } from "react";
import { useDemo } from "./DemoContext";
import { Layout } from "./components/Layout";
import { PageSkeleton } from "./components/Skeleton";
import { LandingPage } from "./pages/LandingPage";
import { LoginPage } from "./pages/LoginPage";
import { RegisterPage } from "./pages/RegisterPage";
import { QuickDemoPage } from "./pages/QuickDemoPage";
import { CustomerPage } from "./pages/CustomerPage";
import { ScanPage } from "./pages/ScanPage";
import { PayPage } from "./pages/PayPage";
import { ReceiptPage } from "./pages/ReceiptPage";
import { HistoryPage } from "./pages/HistoryPage";
import { MerchantPage } from "./pages/MerchantPage";
import { AssistedAccessPage } from "./pages/AssistedAccessPage";
import { SimulatorPage } from "./pages/SimulatorPage";
import { ArchitecturePage } from "./pages/ArchitecturePage";
import { ProfilePage } from "./pages/ProfilePage";
import type { UserRole } from "./types";

function ProtectedRoute({
  role,
  children,
}: {
  role?: UserRole;
  children: ReactElement;
}) {
  const { session, authReady } = useDemo();
  const location = useLocation();

  if (!authReady) {
    return <PageSkeleton rows={2} />;
  }

  if (!session) {
    return <Navigate to={`/login?next=${encodeURIComponent(location.pathname)}`} replace />;
  }

  if (role && session.role !== role) {
    return <Navigate to={session.role === "merchant" ? "/merchant" : "/customer"} replace />;
  }

  return children;
}

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<LandingPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/auth" element={<Navigate to="/login" replace />} />
        <Route path="/demo" element={<QuickDemoPage />} />
        <Route
          path="/customer"
          element={
            <ProtectedRoute role="customer">
              <CustomerPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/customer/scan"
          element={
            <ProtectedRoute role="customer">
              <ScanPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/customer/history"
          element={
            <ProtectedRoute role="customer">
              <HistoryPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/merchant"
          element={
            <ProtectedRoute role="merchant">
              <MerchantPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/profile"
          element={
            <ProtectedRoute>
              <ProfilePage />
            </ProtectedRoute>
          }
        />
        <Route path="/assisted" element={<AssistedAccessPage />} />
        <Route path="/simulator" element={<SimulatorPage />} />
        <Route path="/pay/:id" element={<PayPage />} />
        <Route path="/receipt/:id" element={<ReceiptPage />} />
        <Route path="/architecture" element={<ArchitecturePage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
