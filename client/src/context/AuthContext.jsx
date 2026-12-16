import { createContext, useContext, useState, useEffect, useCallback } from "react";
import api from "../services/api";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true); // true until /me check completes

  // Check existing session on mount via HttpOnly cookie
  const checkAuth = useCallback(async () => {
    try {
      const res = await api.get("/auth/me");
      setUser(res.data.user);
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    checkAuth();
  }, [checkAuth]);

  const login = async (_token, newUser) => {
    // Set initial user, then refresh from /me to get full data (club_id etc.)
    setUser(newUser);
    try {
      const res = await api.get("/auth/me");
      setUser(res.data.user);
    } catch {
      // /me failed — keep the partial user from login response
    }
  };

  const logout = async () => {
    try {
      await api.post("/auth/logout");
    } catch {
      // ignore network errors on logout
    }
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{
      user,
      loading,
      login,
      logout,
      isAuthenticated: !!user,
      hasRole: (...roles) => !!user && roles.includes(user.role),
      isStaff: !!user && user.role === "staff",
      isCoach: !!user && user.role === "coach",
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
