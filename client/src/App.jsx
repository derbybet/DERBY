import { lazy, Suspense } from "react";
import { BrowserRouter, Routes, Route } from "react-router";
import AccountHeader from "./components/organisms/navigation/AccountHeader";
import SiteNavigation from "./components/organisms/navigation/SiteNavigation";
import { Toaster } from "./components/ui/toaster";
import ProtectedRoute from "./routes/ProtectedRoute";

const PartnerHome = lazy(() => import("./pages/PartnerHome"));
const AccountPage = lazy(() => import("./pages/AccountPage"));
const HomePage = lazy(() => import("./pages/HomePage"));
const LoginPage = lazy(() => import("./pages/LoginPage"));
const RegisterPage = lazy(() => import("./pages/RegisterPage"));
const BalancePage = lazy(() => import("./pages/BalancePage"));
const DemoDepositCryptoPage = lazy(() => import("./pages/DemoDepositCryptoPage"));
const BetsPage = lazy(() => import("./pages/BetsPage"));
const LeaguePage = lazy(() => import("./pages/LeaguePage"));
const AdminPage = lazy(() => import("./pages/AdminPage"));
const NotFoundPage = lazy(() => import("./pages/NotFoundPage"));
const MatchPage = lazy(() => import("./pages/MatchPage"));
const MatchMarketsPage = lazy(() => import("./pages/MatchMarketsPage"));
const CasinoPage = lazy(() => import("./pages/CasinoPage"));

function App() {
  return (
    <BrowserRouter>
      <SiteNavigation />
      <AccountHeader />
      <Suspense fallback={<div role="status" aria-live="polite" style={{ minHeight: "55vh", display: "grid", placeItems: "center", color: "#b9c9d9", fontSize: 13 }}>در حال بارگذاری…</div>}>
        <Routes>
          <Route path="/" element={<PartnerHome />} />
          <Route path="/platform-preview" element={<HomePage />} />
          <Route path="/league/:leagueSlug" element={<LeaguePage />} />
          <Route path="/match/:matchId" element={<MatchPage />} />
          <Route path="/match-centre/:matchId" element={<MatchMarketsPage />} />
          <Route path="/casino" element={<CasinoPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route element={<ProtectedRoute />}>
            <Route path="/account" element={<AccountPage />} />
          </Route>
          <Route element={<ProtectedRoute />}>
            <Route path="/admin/*" element={<AdminPage />} />
            <Route path="/balance" element={<BalancePage />} />
            <Route path="/balance/deposit" element={<DemoDepositCryptoPage />} />
            <Route path="/user/bets" element={<BetsPage />} />
          </Route>
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </Suspense>
      <Toaster />
    </BrowserRouter>
  );
}

export default App;
