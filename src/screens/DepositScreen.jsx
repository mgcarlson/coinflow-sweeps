import TopBar from "../components/TopBar.jsx";
import TopUpCheckout from "../components/TopUpCheckout.jsx";

export default function DepositScreen({
  nav,
  merchantId,
  env,
  sessionKey,
  userId,
  savedCards,
  lastPaymentId,
  onDepositSuccess,
  onCardsSynced,
}) {
  return (
    <div className="screen">
      <TopBar title="Get Coins" subtitle="Add SC to your wallet" onBack={() => nav.pop()} />
      <TopUpCheckout
        merchantId={merchantId}
        env={env}
        sessionKey={sessionKey}
        userId={userId}
        savedCards={savedCards}
        lastPaymentId={lastPaymentId}
        onDepositSuccess={(payload) => {
          onDepositSuccess(payload);
          nav.pop();
        }}
        onCardsSynced={onCardsSynced}
      />
    </div>
  );
}
