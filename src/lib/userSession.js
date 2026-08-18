const USER_ID_KEY = "coinflow_demo_user_id_v1";
const ROLE_KEY = "coinflow_demo_role_v1";

export function loadUserId() {
  try {
    return localStorage.getItem(USER_ID_KEY) || "";
  } catch {
    return "";
  }
}

export function saveUserId(userId) {
  try {
    localStorage.setItem(USER_ID_KEY, userId);
  } catch {
    // ignore write failures (e.g. private browsing)
  }
}

export function loadUserRole() {
  try {
    return localStorage.getItem(ROLE_KEY) || "";
  } catch {
    return "";
  }
}

export function saveSession({ userId, role }) {
  try {
    localStorage.setItem(USER_ID_KEY, userId);
    localStorage.setItem(ROLE_KEY, role);
  } catch {
    // ignore
  }
}

export function clearUserId() {
  try {
    localStorage.removeItem(USER_ID_KEY);
    localStorage.removeItem(ROLE_KEY);
  } catch {
    // ignore
  }
}
