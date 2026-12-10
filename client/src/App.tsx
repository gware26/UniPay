import { Navigate, Route, Routes } from "react-router-dom";
import { Layout } from "./components/Layout";
import { LandingPage } from "./pages/LandingPage";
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
import { AuthPage } from "./pages/AuthPage";

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<LandingPage />} />
        <Route path="/demo" element={<QuickDemoPage />} />
        <Route path="/customer" element={<CustomerPage />} />
        <Route path="/customer/scan" element={<ScanPage />} />
        <Route path="/customer/history" element={<HistoryPage />} />
        <Route path="/merchant" element={<MerchantPage />} />
        <Route path="/assisted" element={<AssistedAccessPage />} />
        <Route path="/simulator" element={<SimulatorPage />} />
        <Route path="/pay/:id" element={<PayPage />} />
        <Route path="/receipt/:id" element={<ReceiptPage />} />
        <Route path="/architecture" element={<ArchitecturePage />} />
        <Route path="/auth" element={<AuthPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
