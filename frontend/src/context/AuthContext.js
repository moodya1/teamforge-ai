import { createContext, useContext, useEffect, useState, useCallback } from "react";
import { fetchMe, tokenStore, workspaceStore } from "@/lib/api";

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null); // null=checking, false=guest, object=authed
  const [ready, setReady] = useState(false);

  const bootstrap = useCallback(async () => {
    if (!tokenStore.get()) { setUser(false); setReady(true); return; }
    try {
      const data = await fetchMe();
      setUser(data.user);
    } catch {
      tokenStore.clear(); workspaceStore.clear(); setUser(false);
    } finally { setReady(true); }
  }, []);

  useEffect(() => { bootstrap(); }, [bootstrap]);

  const signIn = (token, u) => { tokenStore.set(token); setUser(u); };
  const signOut = () => { tokenStore.clear(); workspaceStore.clear(); setUser(false); };

  return (
    <AuthContext.Provider value={{ user, ready, signIn, signOut, setUser }}>
      {children}
    </AuthContext.Provider>
  );
}
