import {
  useEffect,
  useState,
} from "react";

import AuthContext from "./authContext";

import {
  loginAccount,
  registerAccount,
  getCurrentUser,
  logoutAccount,
} from "../services/authApi";


function AuthProvider({ children }) {
  // ========================================
  // GLOBAL AUTHENTICATION STATE
  // ========================================

  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState("");

  // ========================================
  // RESTORE AUTHENTICATION ON PAGE LOAD
  // ========================================

  useEffect(() => {

    let active = true;

    async function initializeAuthentication() {

      try {

        const data = await getCurrentUser();

        if (active) {
          setUser(data.user);
          setAuthError("");
        }

      } catch (error) {

        if (!active) {
          return;
        }

        setUser(null);

        if (error.status === 401) {
          setAuthError("");
        } else {
          setAuthError(
            error.message ||
            "Could not verify your login session."
          );
        }

      } finally {

        if (active) {
          setLoading(false);
        }
      }
    }

    initializeAuthentication();

    return () => {
      active = false;
    };

  }, []);


  // ========================================
  // RETRY AUTHENTICATION CHECK
  // ========================================

  async function refreshAuthentication() {

    setLoading(true);
    setAuthError("");

    try {

      const data = await getCurrentUser();

      setUser(data.user);

    } catch (error) {

      setUser(null);

      if (error.status !== 401) {
        setAuthError(error.message);
      }

    } finally {

      setLoading(false);
    }
  }


  // ========================================
  // REGISTER USER
  // ========================================

  async function register(userData) {

    return registerAccount(userData);
  }


  // ========================================
  // LOGIN USER
  // ========================================

  async function login(credentials) {

    const data = await loginAccount(credentials);

    setUser(data.user);

    setAuthError("");

    return data.user;
  }


  // ========================================
  // LOGOUT USER
  // ========================================

  async function logout() {

    await logoutAccount();

    setUser(null);

    setAuthError("");
  }


  // ========================================
  // CONTEXT VALUE
  // ========================================

  const value = {
    user,

    loading,

    authError,

    isAuthenticated: Boolean(user),

    register,

    login,

    logout,

    refreshAuthentication,
  };


  return (

    <AuthContext.Provider value={value}>

      {children}

    </AuthContext.Provider>

  );
}

export default AuthProvider;