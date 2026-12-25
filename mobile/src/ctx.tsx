import {
  createContext,
  use,
  useCallback,
  useEffect,
  useMemo,
  useState,
  type PropsWithChildren,
} from "react";
import {
  ApiError,
  fetchMe,
  loginWithPassword,
  logoutToken,
  type Capabilities,
  type MobileUser,
  type Ward,
} from "@/lib/api";
import {
  clearStoredSession,
  loadStoredSession,
  saveStoredSession,
} from "@/lib/storage";

export type AuthStatus = "loading" | "signedOut" | "signedIn";

export interface ActiveSession {
  token: string;
  expiresAt: string;
  user: MobileUser;
  ward: Ward | null;
  capabilities: Capabilities;
}

interface RestoreResult {
  session: ActiveSession | null;
  error: string | null;
}

interface AuthContextValue {
  status: AuthStatus;
  session: ActiveSession | null;
  bootError: string | null;
  retryRestore: () => Promise<void>;
  refreshSession: () => Promise<void>;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth(): AuthContextValue {
  const value = use(AuthContext);
  if (!value) {
    throw new Error("useAuth must be used inside <AuthProvider />");
  }
  return value;
}

async function restoreSession(): Promise<RestoreResult> {
  const stored = await loadStoredSession();
  if (!stored) return { session: null, error: null };

  if (new Date(stored.expiresAt).getTime() <= Date.now()) {
    await clearStoredSession();
    return { session: null, error: null };
  }

  try {
    const me = await fetchMe(stored.token);
    return {
      session: {
        token: stored.token,
        expiresAt: stored.expiresAt,
        user: me.user,
        ward: me.ward,
        capabilities: me.capabilities,
      },
      error: null,
    };
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      await clearStoredSession();
      return { session: null, error: null };
    }
    return {
      session: null,
      error:
        error instanceof Error
          ? error.message
          : "Could not restore your session.",
    };
  }
}

export function AuthProvider({ children }: PropsWithChildren) {
  const [status, setStatus] = useState<AuthStatus>("loading");
  const [session, setSession] = useState<ActiveSession | null>(null);
  const [bootError, setBootError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    restoreSession().then((result) => {
      if (!active) return;
      setSession(result.session);
      setBootError(result.error);
      setStatus(result.session ? "signedIn" : "signedOut");
    });
    return () => {
      active = false;
    };
  }, []);

  const retryRestore = useCallback(async () => {
    const result = await restoreSession();
    setSession(result.session);
    setBootError(result.error);
    setStatus(result.session ? "signedIn" : "signedOut");
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    const result = await loginWithPassword(email, password);
    const me = await fetchMe(result.token);
    const stored = { token: result.token, expiresAt: result.expiresAt };
    await saveStoredSession(stored);
    setBootError(null);
    setSession({
      ...stored,
      user: me.user,
      ward: me.ward,
      capabilities: me.capabilities,
    });
    setStatus("signedIn");
  }, []);

  const refreshSession = useCallback(async () => {
    const token = session?.token;
    const expiresAt = session?.expiresAt;
    if (!token || !expiresAt) return;
    const me = await fetchMe(token);
    setSession({
      token,
      expiresAt,
      user: me.user,
      ward: me.ward,
      capabilities: me.capabilities,
    });
  }, [session?.token, session?.expiresAt]);

  const signOut = useCallback(async () => {
    const token = session?.token;
    setSession(null);
    setBootError(null);
    setStatus("signedOut");
    await clearStoredSession();
    if (token) {
      try {
        await logoutToken(token);
      } catch {
        // Local sign-out already succeeded; the server token will expire.
      }
    }
  }, [session?.token]);

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      session,
      bootError,
      retryRestore,
      refreshSession,
      signIn,
      signOut,
    }),
    [status, session, bootError, retryRestore, refreshSession, signIn, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
