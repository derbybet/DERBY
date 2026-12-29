import AuthContext from "@/context/authContext";
import React, { useContext } from "react";
import { Navigate, Outlet, useLocation } from "react-router";

const ProtectedRoute = () => {
  const { user, loading } = useContext(AuthContext);
  const location = useLocation();

  // Wait for Supabase to restore the saved session before redirecting.
  // Otherwise a refresh briefly looks like a logout and loses the current page.
  if (loading) {
    return (
      <main dir="rtl" style={{ minHeight: "45vh", display: "grid", placeItems: "center", color: "#e8b95c", background: "#071426" }}>
        <p>در حال بررسی ورود به حساب…</p>
      </main>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  return <Outlet />;
};

export default ProtectedRoute;
