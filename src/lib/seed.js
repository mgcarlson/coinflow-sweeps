// Playable sweeps games — wager SC from the local balance ledger.
export const GAMES = [
  { id: "plinko", title: "Plinko Drop", tag: "Arcade", icon: "CircleDot", gradient: "grad-e", playable: true },
  { id: "roulette", title: "Neon Wheel", tag: "Roulette", icon: "Sparkles", gradient: "grad-a", playable: true },
  { id: "slots", title: "Lucky Reels", tag: "Slots", icon: "Cherry", gradient: "grad-c", playable: true },
];

export const BET_PRESETS = [100, 500, 1000, 2500, 5000];

export function seedState() {
  return {
    userId: "user_demo_001",
    userDisplayName: "Jordan P.",
    balanceCents: 0,
    holdCents: 0,
    linkedMethods: [],
    recentWins: [],
    history: [],
    depositHistory: [],
    savedCards: [],
    lastPaymentId: null,
  };
}

export function newUserState(userId) {
  return {
    ...seedState(),
    userId,
    userDisplayName: userId,
  };
}

export function statusLabel(s) {
  return {
    pending: "Under Review",
    denied: "Declined",
    processing: "Processing",
    completed: "Completed",
    failed: "Failed",
  }[s] || s;
}
