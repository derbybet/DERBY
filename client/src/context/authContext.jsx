import React, { createContext, useEffect, useState } from "react";
import { getSupabase } from "@/services/supabaseClient";

const AuthContext = createContext({
  user: null,
  session: null,
  loading: true,
  logout: async () => {}
});

export const AuthProvider = ({ children }) => {
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    let subscription;
    try {
      const supabase = getSupabase();
      supabase.auth.getSession().then(({ data, error }) => {
        if (!alive) return;
        if (!error) setSession(data.session || null);
        setLoading(false);
      }).catch(() => { if (alive) setLoading(false); });
      const result = supabase.auth.onAuthStateChange((_event, nextSession) => {
        if (alive) setSession(nextSession || null);
      });
      subscription = result.data.subscription;
    } catch (error) {
      console.error("Supabase auth initialization:", error);
      setLoading(false);
    }
    return () => {
      alive = false;
      subscription?.unsubscribe();
    };
  }, []);

  const logout = async () => {
    const supabase = getSupabase();
    await supabase.auth.signOut();
    setSession(null);
  };

  return (
    <AuthContext.Provider value={{ user: session?.user || null, session, loading, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

export default AuthContext;
