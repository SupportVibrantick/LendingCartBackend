import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { Toaster } from "react-hot-toast";
import "./index.css";
import App from "./App.jsx";

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <App />
    <Toaster
      position="top-right"
      toastOptions={{
        style: {
          background: "#ffffff",
          color: "#0f172a",
          border: "1px solid rgba(15,23,42,0.12)",
          boxShadow: "0 10px 30px rgba(15,23,42,0.08)",
        },
      }}
    />
  </StrictMode>,
);
