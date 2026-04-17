const CURRENT_USER_STORAGE_KEY = "stockai.currentUser";
const AUTH_TOKEN_STORAGE_KEY = "stockai.authToken";
const LOGIN_NOTIFICATION_KEY = "stockai.loginNotification";

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000").replace(/\/$/, "");

function readJson(key, fallback) {
  try {
    const value = localStorage.getItem(key);
    return value ? JSON.parse(value) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

function sanitizeUser(user) {
  if (!user) {
    return null;
  }

  return {
    name: user.name,
    email: user.email,
  };
}

function parseApiError(error, fallbackMessage) {
  if (error && typeof error === "object" && "detail" in error) {
    const detail = error.detail;
    if (typeof detail === "string") {
      return detail;
    }
  }
  return fallbackMessage;
}

async function apiRequest(path, options = {}) {
  let response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      headers: {
        "Content-Type": "application/json",
        ...(options.headers || {}),
      },
      ...options,
    });
  } catch {
    throw new Error(`Cannot reach backend API at ${API_BASE_URL}. Start the backend server and try again.`);
  }

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(parseApiError(data, "Request failed."));
  }

  return data;
}

function getAuthToken() {
  return localStorage.getItem(AUTH_TOKEN_STORAGE_KEY);
}

function persistSession({ accessToken, user, loginNotificationSent }) {
  localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, accessToken);
  writeJson(CURRENT_USER_STORAGE_KEY, sanitizeUser(user));
  writeJson(LOGIN_NOTIFICATION_KEY, {
    sent: loginNotificationSent,
    email: user.email,
    timestamp: new Date().toISOString(),
  });
}

export function getCurrentUser() {
  return sanitizeUser(readJson(CURRENT_USER_STORAGE_KEY, null));
}

export function consumeLoginNotification() {
  const value = readJson(LOGIN_NOTIFICATION_KEY, null);
  localStorage.removeItem(LOGIN_NOTIFICATION_KEY);
  return value;
}

export async function signupUser({ name, email, password }) {
  const normalizedEmail = email.trim().toLowerCase();

  try {
    await apiRequest("/signup", {
      method: "POST",
      body: JSON.stringify({
        name: name.trim(),
        email: normalizedEmail,
        password,
      }),
    });

    return await loginUser({ email: normalizedEmail, password });
  } catch (error) {
    return { ok: false, error: error.message || "Unable to create account." };
  }
}

export async function loginUser({ email, password }) {
  const normalizedEmail = email.trim().toLowerCase();

  try {
    const data = await apiRequest("/login", {
      method: "POST",
      body: JSON.stringify({
        email: normalizedEmail,
        password,
      }),
    });

    const user = {
      name: data.name || normalizedEmail.split("@")[0],
      email: data.email || normalizedEmail,
    };

    persistSession({
      accessToken: data.access_token,
      user,
      loginNotificationSent: Boolean(data.login_notification_sent),
    });

    return { ok: true, user };
  } catch (error) {
    return { ok: false, error: error.message || "Invalid email or password." };
  }
}

export async function getAccountSettings() {
  const token = getAuthToken();
  if (!token) {
    return { ok: false, error: "Not authenticated." };
  }

  try {
    const data = await apiRequest("/settings", {
      headers: { Authorization: `Bearer ${token}` },
    });

    return {
      ok: true,
      settings: {
        name: data.name,
        email: data.email,
        loginEmailNotifications: Boolean(data.login_email_notifications),
      },
    };
  } catch (error) {
    return { ok: false, error: error.message || "Unable to fetch settings." };
  }
}

export async function updateAccountSettings({ loginEmailNotifications }) {
  const token = getAuthToken();
  if (!token) {
    return { ok: false, error: "Not authenticated." };
  }

  try {
    const data = await apiRequest("/settings", {
      method: "PUT",
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        login_email_notifications: Boolean(loginEmailNotifications),
      }),
    });

    return {
      ok: true,
      settings: {
        name: data.name,
        email: data.email,
        loginEmailNotifications: Boolean(data.login_email_notifications),
      },
    };
  } catch (error) {
    return { ok: false, error: error.message || "Unable to save settings." };
  }
}

export function logoutUser() {
  localStorage.removeItem(CURRENT_USER_STORAGE_KEY);
  localStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
}
