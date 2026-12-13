import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";
import { setAdminApiToken, setApiToken } from "@/lib/api";

const TOKEN_KEY = "pvrd_token";
const ADMIN_TOKEN_KEY = "pvrd_admin_token";
const ADMIN_NAME_KEY = "pvrd_admin_name";
const ADMIN_EXPIRES_KEY = "pvrd_admin_expires";
const ACCOUNT_NAME_KEY = "pvrd_account_name";
const ACCOUNT_TYPE_KEY = "pvrd_account_type";

export type AccountUserType = "retailer" | "contractor" | "consumer";

export function priceLabelForUserType(
  userType: AccountUserType | string | null | undefined,
  tradeFallback = false,
): "Trade" | "Contractor" | "Consumer" {
  if (userType === "retailer") return "Trade";
  if (userType === "contractor") return "Contractor";
  if (userType === "consumer") return "Consumer";
  return tradeFallback ? "Trade" : "Consumer";
}

function webStorage() {
  if (typeof localStorage === "undefined") return null;
  return localStorage;
}

async function readKey(key: string) {
  try {
    if (Platform.OS === "web") return webStorage()?.getItem(key) ?? null;
    return await SecureStore.getItemAsync(key);
  } catch {
    return null;
  }
}

async function writeKey(key: string, value: string) {
  if (Platform.OS === "web") {
    webStorage()?.setItem(key, value);
    return;
  }
  await SecureStore.setItemAsync(key, value);
}

async function clearKey(key: string) {
  if (Platform.OS === "web") {
    webStorage()?.removeItem(key);
    return;
  }
  await SecureStore.deleteItemAsync(key);
}

type AdminProfile = {
  name?: string | null;
  expiresAt?: string | null;
};

type SessionValue = {
  token: string | null;
  adminToken: string | null;
  adminName: string | null;
  adminExpiresAt: string | null;
  accountName: string | null;
  userType: AccountUserType | null;
  ready: boolean;
  signIn: (token: string, accountName?: string | null, userType?: AccountUserType | null) => Promise<void>;
  setAccountName: (name: string | null) => Promise<void>;
  signOut: () => Promise<void>;
  setAdminSession: (token: string | null, profile?: AdminProfile | null) => Promise<void>;
};

const SessionContext = createContext<SessionValue | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(null);
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [adminName, setAdminName] = useState<string | null>(null);
  const [adminExpiresAt, setAdminExpiresAt] = useState<string | null>(null);
  const [accountName, setAccountName] = useState<string | null>(null);
  const [userType, setUserType] = useState<AccountUserType | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    Promise.all([
      readKey(TOKEN_KEY),
      readKey(ADMIN_TOKEN_KEY),
      readKey(ADMIN_NAME_KEY),
      readKey(ADMIN_EXPIRES_KEY),
      readKey(ACCOUNT_NAME_KEY),
      readKey(ACCOUNT_TYPE_KEY),
    ])
      .then(([stored, admin, storedAdminName, storedAdminExpires, name, type]) => {
        setApiToken(stored);
        setAdminApiToken(admin);
        setToken(stored);
        setAdminToken(admin);
        setAdminName(admin ? storedAdminName : null);
        setAdminExpiresAt(admin ? storedAdminExpires : null);
        setAccountName(name);
        setUserType(
          type === "retailer" || type === "contractor" || type === "consumer" ? type : null,
        );
      })
      .finally(() => setReady(true));
  }, []);

  const value = useMemo<SessionValue>(
    () => ({
      token,
      adminToken,
      adminName,
      adminExpiresAt,
      accountName,
      userType,
      ready,
      async signIn(next, name, type) {
        await writeKey(TOKEN_KEY, next);
        if (name) await writeKey(ACCOUNT_NAME_KEY, name);
        else await clearKey(ACCOUNT_NAME_KEY);
        if (type) await writeKey(ACCOUNT_TYPE_KEY, type);
        else await clearKey(ACCOUNT_TYPE_KEY);
        setApiToken(next);
        setToken(next);
        setAccountName(name ?? null);
        setUserType(type ?? null);
      },
      async setAccountName(name) {
        if (name) await writeKey(ACCOUNT_NAME_KEY, name);
        else await clearKey(ACCOUNT_NAME_KEY);
        setAccountName(name);
      },
      async signOut() {
        await clearKey(TOKEN_KEY);
        await clearKey(ACCOUNT_NAME_KEY);
        await clearKey(ACCOUNT_TYPE_KEY);
        setApiToken(null);
        setToken(null);
        setAccountName(null);
        setUserType(null);
      },
      async setAdminSession(next, profile) {
        if (next) {
          await writeKey(ADMIN_TOKEN_KEY, next);
          if (profile) {
            const name = profile.name?.trim() || "";
            const expiresAt = profile.expiresAt?.trim() || "";
            if (name) await writeKey(ADMIN_NAME_KEY, name);
            else await clearKey(ADMIN_NAME_KEY);
            if (expiresAt) await writeKey(ADMIN_EXPIRES_KEY, expiresAt);
            else await clearKey(ADMIN_EXPIRES_KEY);
            setAdminName(name || null);
            setAdminExpiresAt(expiresAt || null);
          }
        } else {
          await clearKey(ADMIN_TOKEN_KEY);
          await clearKey(ADMIN_NAME_KEY);
          await clearKey(ADMIN_EXPIRES_KEY);
          setAdminName(null);
          setAdminExpiresAt(null);
        }
        setAdminApiToken(next);
        setAdminToken(next);
      },
    }),
    [accountName, adminExpiresAt, adminName, adminToken, ready, token, userType],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession() {
  const value = useContext(SessionContext);
  if (!value) throw new Error("Session is unavailable.");
  return value;
}
