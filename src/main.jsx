import ReactDOM from "react-dom/client";
import App from "./App.jsx";
import "./styles.css";

// Note: intentionally not wrapped in <React.StrictMode> - this demo relies
// on a couple of one-shot effects (the bank-auth postMessage listener, the
// pending -> result auto-advance) and StrictMode's dev-only double-invoke
// behavior isn't worth the confusion during a live demo.
ReactDOM.createRoot(document.getElementById("root")).render(<App />);
