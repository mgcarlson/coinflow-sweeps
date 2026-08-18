import { useState, useEffect } from "react";
import { CoinflowPurchaseProtection } from "@coinflowlabs/react";
import { coinflowApi } from "./lib/coinflowApi.js";
import { clearUserId, loadUserId, loadUserRole, saveSession } from "./lib/userSession.js";
import { currentPageUrl } from "./lib/bankAuth.js";
import { MockCoinflow, mapWithdrawerToMethods } from "./lib/mockCoinflow.js";
import { seedState, newUserState, GAMES } from "./lib/seed.js";
import { initSandboxNSure } from "./lib/chargebackProtection.js";
import {
  findAccountByRequestId,
  listAccounts,
  loadAccount,
  loadOrCreateAccount,
  saveAccount,
  updateStoredAccount,
} from "./lib/accountStore.js";

import AuthModal from "./modals/AuthModal.jsx";
import BankAuthModal from "./modals/BankAuthModal.jsx";
import TopUpModal from "./modals/TopUpModal.jsx";
import { mergeSavedCards, upsertSavedCard } from "./lib/savedCards.js";

import HomeScreen from "./screens/HomeScreen.jsx";
import WalletScreen from "./screens/WalletScreen.jsx";
import WithdrawAmountScreen from "./screens/WithdrawAmountScreen.jsx";
import ConfirmScreen from "./screens/ConfirmScreen.jsx";
import PendingReviewScreen from "./screens/PendingReviewScreen.jsx";
import FraudConsoleScreen from "./screens/FraudConsoleScreen.jsx";
import ResultScreen from "./screens/ResultScreen.jsx";
import DepositScreen from "./screens/DepositScreen.jsx";
import GameScreen from "./screens/GameScreen.jsx";

export default function App() {
  const initialRole = loadUserRole();
  const initialUserId = loadUserId();
  const [state, setState] = useState(() =>
    initialRole === "player" && initialUserId
      ? loadOrCreateAccount(initialUserId)
      : seedState()
  );
  const [stack, setStack] = useState(() => (initialRole === "admin" ? ["fraud"] : ["home"]));
  const [draft, setDraft] = useState({});
  const [activeRequestId, setActiveRequestId] = useState(null);
  const [activeGameId, setActiveGameId] = useState(null);
  const [userId, setUserId] = useState(initialUserId);
  const [userRole, setUserRole] = useState(initialRole);
  const [showAuth, setShowAuth] = useState(() => !initialRole);
  const [, setAdminVersion] = useState(0);
  const [merchantConfig, setMerchantConfig] = useState({
    merchantId: "",
    env: "sandbox",
    allowedWithdrawSpeeds: "standard,same_day,card",
  });
  const [sessionKey, setSessionKey] = useState("");
  const [showBankAuth, setShowBankAuth] = useState(false);
  const [linkingStatus, setLinkingStatus] = useState(null);
  const [withdrawalPreparing, setWithdrawalPreparing] = useState(false);
  const [withdrawalError, setWithdrawalError] = useState("");
  const [depositPreparing, setDepositPreparing] = useState(false);
  const [depositError, setDepositError] = useState("");
  const [showTopUp, setShowTopUp] = useState(false);
  const [balancePulse, setBalancePulse] = useState(false);

  const nav = {
    push: (screen) => setStack((s) => [...s, screen]),
    pop: () => setStack((s) => (s.length > 1 ? s.slice(0, -1) : s)),
    popToRoot: () => setStack(["home"]),
  };

  const screen = stack[stack.length - 1];
  const activeRequest = state.history.find((h) => h.id === activeRequestId);
  const activeGame = GAMES.find((g) => g.id === activeGameId);
  const availableCents = state.balanceCents - state.holdCents;
  const coinflowEnv = merchantConfig.env || "sandbox";
  const adminQueue =
    userRole === "admin"
      ? listAccounts().flatMap((account) =>
          account.history
            .filter((h) => h.status === "pending" || h.status === "processing")
            .map((h) => ({
              ...h,
              userId: account.userId,
              userDisplayName: h.userDisplayName || account.userDisplayName || account.userId,
            }))
        )
      : [];

  const bankAuth = {
    merchantId: merchantConfig.merchantId,
    sessionKey,
    redirect: currentPageUrl(),
    allowedWithdrawSpeeds: merchantConfig.allowedWithdrawSpeeds,
  };

  useEffect(() => {
    // Sandbox: always pin partnerId to COINFTEST per Coinflow docs.
    if (coinflowEnv !== "prod") {
      initSandboxNSure();
    }
  }, [coinflowEnv]);

  useEffect(() => {
    coinflowApi.fetchConfig().then(setMerchantConfig).catch(() => {
      // Config loads when the backend is up; flows will surface errors.
    });
  }, []);

  function handleAuthComplete(id, mode) {
    if (mode === "admin") {
      saveSession({ userId: "admin", role: "admin" });
      setUserId("admin");
      setUserRole("admin");
      setState(seedState());
      setStack(["fraud"]);
      setShowAuth(false);
      return;
    }

    const account = mode === "signup" ? newUserState(id) : loadAccount(id) || newUserState(id);
    saveAccount(account);
    saveSession({ userId: id, role: "player" });
    setUserId(id);
    setUserRole("player");
    setState(account);
    setStack(["home"]);
    setShowAuth(false);
  }

  function handleSignOut() {
    clearUserId();
    setUserId("");
    setUserRole("");
    setSessionKey("");
    setState(seedState());
    setStack(["home"]);
    setShowAuth(true);
  }

  function openBankAuth() {
    setShowBankAuth(true);
  }

  async function fetchLinkedMethods({ silent = false } = {}) {
    if (!userId) return;
    if (!silent) setLinkingStatus({ type: "info", text: "Loading your linked accounts..." });
    try {
      const withdrawer = await MockCoinflow.fetchWithdrawer(userId);
      const methods = withdrawer ? mapWithdrawerToMethods(withdrawer) : [];
      setState((s) => ({ ...s, linkedMethods: methods }));
      setLinkingStatus(null);
    } catch {
      if (!silent) {
        setLinkingStatus({
          type: "error",
          text: "Couldn't load your linked accounts. Make sure the demo server is running.",
        });
      } else {
        setLinkingStatus(null);
      }
    }
  }

  async function ensureSessionKey() {
    const key = await MockCoinflow.fetchSessionKey(userId);
    setSessionKey(key);
    return key;
  }

  async function beginWithdrawalFlow() {
    setWithdrawalError("");
    if (!userId) {
      setShowAuth(true);
      return;
    }
    setWithdrawalPreparing(true);
    try {
      await ensureSessionKey();
      nav.push("wallet");
      await fetchLinkedMethods({ silent: true });
    } catch (e) {
      setWithdrawalError(e.message || "Couldn't start withdrawal. Is the server running?");
    } finally {
      setWithdrawalPreparing(false);
    }
  }

  async function beginDepositFlow() {
    setDepositError("");
    if (!userId) {
      setShowAuth(true);
      return;
    }
    setDepositPreparing(true);
    try {
      await ensureSessionKey();
      setShowTopUp(true);
    } catch (e) {
      setDepositError(e.message || "Couldn't start deposit. Is the server running?");
    } finally {
      setDepositPreparing(false);
    }
  }

  function handleAccountLinked() {
    setShowBankAuth(false);
    fetchLinkedMethods();
  }

  function selectMethodAndWithdraw(method) {
    setDraft({ method });
    nav.push("withdraw");
  }

  function goToWithdrawPicker() {
    setDraft({});
    nav.push("withdraw");
  }

  function openGame(game) {
    setActiveGameId(game.id);
    nav.push("game");
  }

  function spendBalance(amountCents) {
    if (availableCents < amountCents) return false;
    setState((s) => ({ ...s, balanceCents: s.balanceCents - amountCents }));
    return true;
  }

  function creditWin(amountCents, gameTitle) {
    setState((s) => ({
      ...s,
      balanceCents: s.balanceCents + amountCents,
      recentWins: [
        { game: gameTitle, amountCents, when: "Just now" },
        ...s.recentWins,
      ].slice(0, 8),
    }));
  }

  function handleDepositSuccess({ paymentId, paidCents, creditedCents, method, saveCard, savedCard }) {
    setState((s) => {
      let savedCards = s.savedCards || [];
      let lastPaymentId = s.lastPaymentId || null;
      if (savedCard) {
        const forOneClick = Boolean(saveCard);
        savedCards = upsertSavedCard(savedCards, {
          ...savedCard,
          originalPaymentId: forOneClick
            ? savedCard.originalPaymentId || paymentId
            : savedCard.originalPaymentId || null,
        });
        if (forOneClick) {
          lastPaymentId = savedCard.originalPaymentId || paymentId || lastPaymentId;
        }
      }
      return {
        ...s,
        balanceCents: s.balanceCents + creditedCents,
        lastPaymentId,
        savedCards,
        depositHistory: [
          {
            id: paymentId,
            paidCents,
            creditedCents,
            method,
            createdAt: Date.now(),
          },
          ...(s.depositHistory || []),
        ],
      };
    });
    setBalancePulse(true);
    window.setTimeout(() => setBalancePulse(false), 1400);
  }

  function handleCardsSynced(cards) {
    setState((s) => ({
      ...s,
      savedCards: mergeSavedCards(s.savedCards, cards),
    }));
  }

  function submitWithdrawal() {
    const { method, amountCents, option } = draft;
    const id = "req_" + Math.random().toString(36).slice(2, 10);
    const request = {
      id,
      userId,
      userDisplayName: state.userDisplayName,
      amountCents,
      feeCents: option.feeCents,
      speed: option.speed,
      effectiveSpeed: option.speed,
      destination: method,
      status: "pending",
      createdAt: Date.now(),
    };
    setState((s) => ({
      ...s,
      holdCents: s.holdCents + amountCents,
      history: [request, ...s.history],
    }));
    setActiveRequestId(id);
    nav.push("pending");
  }

  async function resolveRequest(id, action) {
    const ownerAccount = userRole === "admin" ? findAccountByRequestId(id) : state;
    const req = ownerAccount?.history.find((h) => h.id === id);
    if (!req) return;

    const updateOwner = (updater) => {
      if (userRole === "admin") {
        updateStoredAccount(ownerAccount.userId, updater);
        setAdminVersion((v) => v + 1);
      } else {
        setState((s) => updater(s));
      }
    };

    if (action === "deny") {
      updateOwner((account) => ({
        ...account,
        holdCents: Math.max(0, account.holdCents - req.amountCents),
        history: account.history.map((h) =>
          h.id === id ? { ...h, status: "denied", denyReason: "Withdrawal declined by review" } : h
        ),
      }));
      return;
    }

    updateOwner((account) => ({
      ...account,
      history: account.history.map((h) => (h.id === id ? { ...h, status: "processing" } : h)),
    }));

    try {
      const resp = req.destination.token
        ? await MockCoinflow.initiatePayoutDelegatedReal({
            userId: ownerAccount.userId,
            speed: req.speed,
            account: req.destination.token,
            amountCents: req.amountCents,
          })
        : await MockCoinflow.initiatePayoutDelegated(req);
      updateOwner((account) => ({
        ...account,
        balanceCents: account.balanceCents - req.amountCents,
        holdCents: Math.max(0, account.holdCents - req.amountCents),
        history: account.history.map((h) =>
          h.id === id
            ? { ...h, status: "completed", signature: resp.signature, effectiveSpeed: resp.effectiveSpeed }
            : h
        ),
      }));
    } catch (e) {
      updateOwner((account) => ({
        ...account,
        holdCents: Math.max(0, account.holdCents - req.amountCents),
        history: account.history.map((h) => (h.id === id ? { ...h, status: "failed", denyReason: e.message } : h)),
      }));
    }
  }

  useEffect(() => {
    if (screen !== "pending") return;
    const req = state.history.find((h) => h.id === activeRequestId);
    if (req && ["completed", "denied", "failed"].includes(req.status)) {
      nav.push("result");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.history, screen]);

  useEffect(() => {
    if (userRole === "player" && userId) {
      saveAccount({ ...state, userId, userDisplayName: state.userDisplayName || userId });
    }
  }, [state, userId, userRole]);

  let body;
  if (screen === "home") {
    body = (
      <HomeScreen
        state={state}
        nav={nav}
        onWithdraw={beginWithdrawalFlow}
        onDeposit={beginDepositFlow}
        onPlayGame={openGame}
        withdrawalPreparing={withdrawalPreparing}
        depositPreparing={depositPreparing}
        withdrawalError={withdrawalError}
        depositError={depositError}
        onSignOut={handleSignOut}
        balancePulse={balancePulse}
      />
    );
  } else if (screen === "deposit") {
    body = (
      <DepositScreen
        nav={nav}
        merchantId={merchantConfig.merchantId}
        env={merchantConfig.env || "sandbox"}
        sessionKey={sessionKey}
        userId={userId}
        savedCards={state.savedCards}
        lastPaymentId={state.lastPaymentId}
        onDepositSuccess={handleDepositSuccess}
        onCardsSynced={handleCardsSynced}
      />
    );
  } else if (screen === "game" && activeGame) {
    body = (
      <GameScreen
        game={activeGame}
        availableCents={availableCents}
        onSpend={spendBalance}
        onWin={creditWin}
        onTopUp={beginDepositFlow}
        nav={nav}
      />
    );
  } else if (screen === "wallet") {
    body = (
      <WalletScreen
        state={state}
        nav={nav}
        openBankAuth={openBankAuth}
        linkingStatus={linkingStatus}
        onRefreshLinkedMethods={fetchLinkedMethods}
        onSelectMethod={selectMethodAndWithdraw}
        onWithdrawFunds={goToWithdrawPicker}
      />
    );
  } else if (screen === "withdraw") {
    body = <WithdrawAmountScreen state={state} nav={nav} draft={draft} setDraft={setDraft} />;
  } else if (screen === "confirm") {
    body = <ConfirmScreen nav={nav} draft={draft} submitWithdrawal={submitWithdrawal} />;
  } else if (screen === "pending") {
    body = <PendingReviewScreen nav={nav} activeRequest={activeRequest} />;
  } else if (screen === "fraud") {
    body = (
      <FraudConsoleScreen
        nav={nav}
        state={userRole === "admin" ? { history: adminQueue } : state}
        resolveRequest={resolveRequest}
        onSignOut={handleSignOut}
        isAdmin={userRole === "admin"}
      />
    );
  } else if (screen === "result") {
    body = <ResultScreen nav={nav} activeRequest={activeRequest} />;
  }

  return (
    <div className="app-frame">
      {merchantConfig.merchantId && (
        <CoinflowPurchaseProtection
          merchantId={merchantConfig.merchantId}
          coinflowEnv={coinflowEnv}
        />
      )}
      <div className="screen-stage" key={screen}>
        {body}
      </div>
      {showAuth && <AuthModal onComplete={handleAuthComplete} />}
      {showBankAuth && (
        <BankAuthModal bankAuth={bankAuth} onLinked={handleAccountLinked} onClose={() => setShowBankAuth(false)} />
      )}
      {showTopUp && (
        <TopUpModal
          merchantId={merchantConfig.merchantId}
          env={merchantConfig.env || "sandbox"}
          sessionKey={sessionKey}
          userId={userId}
          savedCards={state.savedCards}
          lastPaymentId={state.lastPaymentId}
          onDepositSuccess={handleDepositSuccess}
          onCardsSynced={handleCardsSynced}
          onClose={() => setShowTopUp(false)}
        />
      )}
    </div>
  );
}
