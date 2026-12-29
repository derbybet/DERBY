import axios from "axios";
import { jwtDecode } from "jwt-decode";
import { createContext, useState, useEffect, useLayoutEffect } from "react";
import { RequestInterceptor, ResponseInterceptor } from "@/utils/axiosInterceptors";
import { authAdapter, apiService } from "@/services/api";

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [accessToken, setAccessToken] = useState(null);
  const [user, setUser] = useState(null);

  useEffect(() => {
    apiService.setupTokenHandlers(() => accessToken, (newToken) => setAccessToken(newToken));
  }, [accessToken]);

  const login = (token) => {
    try {
      setAccessToken(token);
      setUser(jwtDecode(token));
    } catch (error) {
      setAccessToken(null);
      setUser(null);
      throw error;
    }
  };

  const logout = async () => {
    setAccessToken(null);
    setUser(null);
    // Logging out locally must work even when the API server is not connected.
    try {
      await authAdapter.logout();
    } catch (error) {
      console.info("Remote logout skipped because the API is unavailable.", error);
    }
  };

  const handleSetBalance = (amount) => {
    const numericAmount = typeof amount === "string" ? parseFloat(amount) : amount;
    setUser((prev) => prev ? ({ ...prev, balance: Number(numericAmount).toFixed(2) }) : prev);
  };

  useEffect(() => {
    let active = true;
    const fetchUser = async () => {
      try {
        const response = await authAdapter.refreshToken();
        if (active && response?.accessToken) login(response.accessToken);
      } catch (error) {
        // A missing backend is expected in the static preview; show the public site anyway.
        if (active) {
          setAccessToken(null);
          setUser(null);
          console.info("Account service is not connected yet.", error);
        }
      }
    };
    fetchUser();
    return () => { active = false; };
  }, []);

  useLayoutEffect(() => {
    const authInterceptor = RequestInterceptor(accessToken);
    return () => axios.interceptors.request.eject(authInterceptor);
  }, [accessToken]);

  useLayoutEffect(() => {
    const refreshInterceptor = ResponseInterceptor(setAccessToken);
    return () => axios.interceptors.response.eject(refreshInterceptor);
  }, []);

  return (
    <AuthContext.Provider value={{ user, login, logout, handleSetBalance }}>
      {children}
    </AuthContext.Provider>
  );
};

export default AuthContext;
