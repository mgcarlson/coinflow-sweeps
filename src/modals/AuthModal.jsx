import { useState } from "react";

export default function AuthModal({ onComplete }) {
  const [mode, setMode] = useState("signin");
  const [userId, setUserId] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  function handleSubmit(e) {
    e.preventDefault();
    const trimmed = mode === "admin" ? "admin" : userId.trim();
    if (!trimmed) {
      setError("Enter a user ID to continue.");
      return;
    }
    if (!/^[a-zA-Z0-9._-]+$/.test(trimmed)) {
      setError("Use letters, numbers, dots, dashes, or underscores only.");
      return;
    }
    if (mode === "admin" && password !== "admin") {
      setError("Use admin / admin for this demo.");
      return;
    }
    onComplete(trimmed, mode);
  }

  return (
    <div className="modal-overlay">
      <div className="modal-panel">
        <h2>{mode === "admin" ? "Admin Sign In" : mode === "signin" ? "Sign In" : "Sign Up"}</h2>
        <div className="card-note">
          {mode === "admin"
            ? "Review pending withdrawals and approve payouts."
            : "Enter a username to start playing. New accounts begin with 0 SC."}
        </div>

        <div className="auth-tabs">
          <button
            type="button"
            className={"auth-tab" + (mode === "signin" ? " active" : "")}
            onClick={() => setMode("signin")}
          >
            Sign In
          </button>
          <button
            type="button"
            className={"auth-tab" + (mode === "signup" ? " active" : "")}
            onClick={() => setMode("signup")}
          >
            Sign Up
          </button>
          <button
            type="button"
            className={"auth-tab" + (mode === "admin" ? " active" : "")}
            onClick={() => setMode("admin")}
          >
            Admin
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          {mode === "admin" ? (
            <>
              <label className="field-label">Admin Password</label>
              <input
                className="field"
                type="password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setError("");
                }}
                placeholder="admin"
                autoFocus
              />
            </>
          ) : (
            <>
              <label className="field-label">Username</label>
              <input
                className="field"
                value={userId}
                onChange={(e) => {
                  setUserId(e.target.value);
                  setError("");
                }}
                placeholder="e.g. player_001"
                autoFocus
              />
            </>
          )}
          {error && <div className="toast error">{error}</div>}
          <button className="btn primary" type="submit" style={{ marginTop: 12 }}>
            {mode === "admin" ? "Open Admin Queue" : mode === "signin" ? "Sign In" : "Create Account"}
          </button>
        </form>
      </div>
    </div>
  );
}
