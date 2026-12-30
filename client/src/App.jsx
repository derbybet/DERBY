import { BrowserRouter, Routes, Route } from "react-router";
import PartnerHome from "./pages/PartnerHome";
import AccountHeader from "./components/organisms/navigation/AccountHeader";
import SiteNavigation from "./components/organisms/navigation/SiteNavigation";
import AccountPage from "./pages/AccountPage";
import HomePage from "./pages/HomePage";
import LoginPage from "./pages/LoginPage";
import RegisterPage from "./pages/RegisterPage";
import { Toaster } from "./components/ui/toaster";
import ProtectedRoute from "./routes/ProtectedRoute";
import BalancePage from "./pages/BalancePage";
import DemoDepositCryptoPage from "./pages/DemoDepositCryptoPage";
import BetsPage from "./pages/BetsPage";
import LeaguePage from "./pages/LeaguePage";
import AdminPage from "./pages/AdminPage";
import NotFoundPage from "./pages/NotFoundPage";
import MatchPage from "./pages/MatchPage";
import MatchMarketsPage from "./pages/MatchMarketsPage";
import CasinoPage from "./pages/CasinoPage";

function App() {
  return (
    <BrowserRouter>
      <SiteNavigation />
      <AccountHeader />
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
      <Toaster />
    </BrowserRouter>
  );
}

export default App;
