import { lazy, Suspense, type ReactElement } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { useDemo } from "./DemoContext";
import { Layout } from "./components/Layout";
import { PageSkeleton } from "./components/Skeleton";
import { LandingPage } from "./pages/LandingPage";
import type { UserRole } from "./types";

const LoginPage = lazy(() => import("./pages/LoginPage").then((m) => ({ default: m.LoginPage })));
const RegisterPage = lazy(() =>
  import("./pages/RegisterPage").then((m) => ({ default: m.RegisterPage })),
);
const QuickDemoPage = lazy(() =>
  import("./pages/QuickDemoPage").then((m) => ({ default: m.QuickDemoPage })),
);
const CustomerPage = lazy(() =>
  import("./pages/CustomerPage").then((m) => ({ default: m.CustomerPage })),
);
const ScanPage = lazy(() => import("./pages/ScanPage").then((m) => ({ default: m.ScanPage })));
const PayPage = lazy(() => import("./pages/PayPage").then((m) => ({ default: m.PayPage })));
const ReceiptPage = lazy(() =>
  import("./pages/ReceiptPage").then((m) => ({ default: m.ReceiptPage })),
);
const HistoryPage = lazy(() =>
  import("./pages/HistoryPage").then((m) => ({ default: m.HistoryPage })),
);
const MerchantPage = lazy(() =>
  import("./pages/MerchantPage").then((m) => ({ default: m.MerchantPage })),
);
const AssistedAccessPage = lazy(() =>
  import("./pages/AssistedAccessPage").then((m) => ({ default: m.AssistedAccessPage })),
);
const SimulatorPage = lazy(() =>
  import("./pages/SimulatorPage").then((m) => ({ default: m.SimulatorPage })),
);
const ArchitecturePage = lazy(() =>
  import("./pages/ArchitecturePage").then((m) => ({ default: m.ArchitecturePage })),
);
const ProfilePage = lazy(() =>
  import("./pages/ProfilePage").then((m) => ({ default: m.ProfilePage })),
);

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
    <Suspense fallback={<PageSkeleton rows={2} />}>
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
    </Suspense>
  );
}
