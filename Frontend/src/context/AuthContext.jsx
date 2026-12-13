import { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import {
  clearStoredSession,
  configureSessionHandlers,
  describeAuthError,
  loadStoredSession,
  loginWithCredentials,
  persistSession,
} from "../lib/auth";
import { backendRoleToFrontend, clearSelectedRole, loadSelectedRole, roleLabelFor } from "../data/roles";

const AuthContext = createContext(null);

function normalizeStoredUser(stored) {
  if (!stored || typeof stored !== "object") return null;
  // Sessions from the old mock login have no tokens; ignore them so people sign in for real.
  if (!stored.accessToken || !stored.refreshToken || !stored.role) return null;
  return { ...stored, isAuthenticated: true };
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => normalizeStoredUser(loadStoredSession()));
  const userRef = useRef(user);
  userRef.current = user;

  // The axios client reads tokens from here. Configured during render (not in an effect)
  // so the first requests of a freshly mounted page already carry the token.
  configureSessionHandlers({
    getSession: () => userRef.current,
    setSession: (session) =>
      setUser((current) =>
        current ? { ...current, accessToken: session.accessToken, refreshToken: session.refreshToken } : current,
      ),
    clearSession: () => {
      clearStoredSession();
      setUser(null);
    },
  });

  useEffect(() => {
    persistSession(user);
  }, [user]);

  const value = useMemo(
    () => ({
      user,
      isAuthenticated: Boolean(user?.isAuthenticated),
      role: user?.role || null,
      async login(credentials) {
        const email = credentials?.username?.trim();
        const password = credentials?.password;
        const selectedRole = credentials?.role || loadSelectedRole();

        if (!email || !password) {
          throw new Error("Email and password are required.");
        }

        let session;
        try {
          session = await loginWithCredentials({ username: email, password });
        } catch (error) {
          throw new Error(describeAuthError(error));
        }

        const role = backendRoleToFrontend[session.user.role];
        if (!role) {
          throw new Error("This account's role is not supported yet.");
        }
        if (selectedRole && selectedRole !== role) {
          throw new Error(
            `This account is registered as ${roleLabelFor(role)}. Choose "${roleLabelFor(role)}" on the role screen to sign in.`,
          );
        }

        const nextUser = {
          id: session.user.id,
          username: email,
          email,
          name: session.user.name,
          role,
          backendRole: session.user.role,
          accessToken: session.accessToken,
          refreshToken: session.refreshToken,
          isAuthenticated: true,
        };

        setUser(nextUser);
        persistSession(nextUser);
        return nextUser;
      },
      logout() {
        clearStoredSession();
        clearSelectedRole();
        setUser(null);
      },
      updateUser(updates) {
        setUser((current) => {
          if (!current) return current;
          const next = typeof updates === "function" ? updates(current) : { ...current, ...updates };
          const normalized = { ...current, ...next, isAuthenticated: true };
          persistSession(normalized);
          return normalized;
        });
      },
    }),
    [user],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider.");
  }
  return context;
}