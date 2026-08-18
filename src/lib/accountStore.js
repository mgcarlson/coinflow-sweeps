import { newUserState } from "./seed.js";

const ACCOUNTS_KEY = "coinflow_sweeps_accounts_v1";

function readAccounts() {
  try {
    const raw = localStorage.getItem(ACCOUNTS_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function writeAccounts(accounts) {
  try {
    localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
  } catch {
    // ignore write failures
  }
}

export function normalizeAccount(account, userId) {
  const base = newUserState(userId || account?.userId || "player");
  return {
    ...base,
    ...account,
    userId: account?.userId || userId || base.userId,
    userDisplayName: account?.userDisplayName || account?.userId || userId || base.userDisplayName,
    linkedMethods: Array.isArray(account?.linkedMethods) ? account.linkedMethods : [],
    recentWins: Array.isArray(account?.recentWins) ? account.recentWins : [],
    history: Array.isArray(account?.history) ? account.history : [],
    depositHistory: Array.isArray(account?.depositHistory) ? account.depositHistory : [],
    savedCards: Array.isArray(account?.savedCards) ? account.savedCards : [],
    lastPaymentId: account?.lastPaymentId || null,
  };
}

export function loadAccount(userId) {
  if (!userId) return null;
  const accounts = readAccounts();
  return accounts[userId] ? normalizeAccount(accounts[userId], userId) : null;
}

export function loadOrCreateAccount(userId) {
  const account = loadAccount(userId) || newUserState(userId);
  saveAccount(account);
  return account;
}

export function saveAccount(account) {
  if (!account?.userId) return;
  const accounts = readAccounts();
  accounts[account.userId] = normalizeAccount(account, account.userId);
  writeAccounts(accounts);
}

export function listAccounts() {
  const accounts = readAccounts();
  return Object.entries(accounts).map(([userId, account]) => normalizeAccount(account, userId));
}

export function findAccountByRequestId(requestId) {
  return listAccounts().find((account) => account.history.some((h) => h.id === requestId)) || null;
}

export function updateStoredAccount(userId, updater) {
  const account = loadOrCreateAccount(userId);
  const next = normalizeAccount(updater(account), userId);
  saveAccount(next);
  return next;
}
