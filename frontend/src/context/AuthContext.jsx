
import { createContext, useContext, useEffect, useState } from "react";
import api from "../services/api";

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(localStorage.getItem("token"));
  const [loading, setLoading] = useState(true);

  // Load user on refresh
  useEffect(() => {
    const loadUser = async () => {
      if (!token) {
        setLoading(false);
        return;
      }

      try {
        const res = await api.get("/auth/me");
        setUser(res.data.user);
      } catch (err) {
        logout();
      } finally {
        setLoading(false);
      }
    };

    loadUser();
  }, [token]);

  const register = async (data) => {
    const res = await api.post("/auth/register", data);
    return res.data;
  };

  // Login user (supports MFA flow)
  // Expects: { username, password }
  const login = async (credentials) => {
    const res = await api.post("/auth/login", credentials);

    // MFA flow: backend returns { requiresMFA, tempToken }
    if (res.data?.requiresMFA) {
      return {
        success: true,
        requiresMFA: true,
        tempToken: res.data.tempToken,
        message: res.data.message,
      };
    }

    if (res.data?.token) {
      localStorage.setItem("token", res.data.token);
      setToken(res.data.token);
      setUser(res.data.user);
    }

    return res.data;
  };

  // Verify OTP during MFA login.
  // Note: /auth/verify-otp requires Authorization: Bearer <tempToken>
  const verifyOTP = async (otp, tempToken) => {
    const res = await api.post(
      "/auth/verify-otp",
      { otp },
      { headers: { Authorization: `Bearer ${tempToken}` } }
    );

    if (res.data?.token) {
      localStorage.setItem("token", res.data.token);
      setToken(res.data.token);
      setUser(res.data.user);
    }

    return res.data;
  };

  const logout = () => {
    localStorage.removeItem("token");
    setToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        register,
        login,
        verifyOTP,
        logout,
        loading,
        isAuthenticated: !!user,
        isAdmin: user?.role === "admin",
      }}
    >
      {!loading && children}
    </AuthContext.Provider>
  );
};

// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => useContext(AuthContext);
