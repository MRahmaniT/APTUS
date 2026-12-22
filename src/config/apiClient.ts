export interface ServerUser {
  id: string;
  email?: string;
  name?: string;
  role?: "member" | "admin" | "manager";
  phone?: string;
  photoURL?: string;
  bio?: string;
}

export interface ServerSession {
  expires_at: number;
  user?: ServerUser;
}

const apiBase = (import.meta.env.VITE_API_BASE || "/api").replace(/\/$/, "");
const dataMode = import.meta.env.VITE_DATA_MODE || "server";
const SESSION_SIGNAL = "aptus.session.signal";
// Remove the previous browser-accessible bearer token on upgrade.
try { localStorage.removeItem("aptus.server.session"); } catch { /* storage disabled */ }

export const isServerDatabaseEnabled = dataMode !== "local";

function notifySessionChange() {
  try { localStorage.setItem(SESSION_SIGNAL, String(Date.now()) + "-" + Math.random()); } catch { /* same-tab session remains valid */ }
}

async function parseResponse(response: Response) {
  if (response.status === 204) return null;
  const text = await response.text();
  let data: any = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text || null;
  }
  if (!response.ok) {
    const message = typeof data === "string" ? data : data?.message || `Server request failed (${response.status})`;
    const error = new Error(message) as Error & { status?: number };
    error.status = response.status;
    throw error;
  }
  return data;
}

export async function apiRequest<T = unknown>(path: string, init: RequestInit = {}): Promise<T> {
  if (!isServerDatabaseEnabled) throw new Error("Server database mode is disabled.");
  const headers = new Headers(init.headers);
  headers.set("X-APTUS-SESSION", "cookie");

  const response = await fetch(`${apiBase}${path.startsWith("/") ? path : `/${path}`}`, {
    ...init,
    credentials: "same-origin",
    headers,
  });
  return parseResponse(response) as Promise<T>;
}

export const ServerAuth = {
  onSessionChange(listener: () => void) {
    const handler = (event: StorageEvent) => {
      if (event.key === SESSION_SIGNAL || event.key === null) listener();
    };
    window.addEventListener("storage", handler);
    return () => window.removeEventListener("storage", handler);
  },

  async restoreSession(): Promise<{ user: ServerUser } | null> {
    if (!isServerDatabaseEnabled) return null;
    try {
      return await apiRequest<{ user: ServerUser }>("/auth/me");
    } catch {
      return null;
    }
  },

  getCodeChannels(signal?: AbortSignal) {
    return apiRequest<{email: boolean; sms: boolean}>("/auth/otp/channels", { signal });
  },

  async requestCode(identifier:string) {
    return apiRequest<{challengeId:string;expiresIn:number;channel:string;retryAfter:number}>("/auth/otp/request",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({identifier})});
  },
  async verifyCode(challengeId:string,code:string,name:string) {
    const payload=await apiRequest<{session:ServerSession;user:ServerUser}>("/auth/otp/verify",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({challengeId,code,name})});
    notifySessionChange();
    return payload;
  },

  async signInWithPassword(email: string, password: string) {
    const payload = await apiRequest<{ session: ServerSession; user: ServerUser }>("/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    notifySessionChange();
    return payload;
  },

  async signUp(name: string, email: string, password: string) {
    const payload = await apiRequest<{ session: ServerSession; user: ServerUser }>("/auth/signup", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, email, password }),
    });
    notifySessionChange();
    return payload;
  },

  async resetPassword(email: string) {
    await apiRequest("/auth/password-reset/request", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email }),
    });
  },

  async signOut() {
    if (isServerDatabaseEnabled) await apiRequest("/auth/logout", { method: "POST" });
    notifySessionChange();
  },
};
