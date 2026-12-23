import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import App from "./App.tsx";
import "./index.css";

if ("serviceWorker" in navigator) {
  if (import.meta.env.PROD) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("/sw.js").catch((error) => {
        console.warn("ServiceWorker registration skipped:", error);
      });
    });
  } else {
    const hadController = Boolean(navigator.serviceWorker.controller);
    Promise.all([
      navigator.serviceWorker
        .getRegistrations()
        .then((regs) => Promise.all(regs.map((r) => r.unregister()))),
      "caches" in window
        ? caches
            .keys()
            .then((keys) =>
              Promise.all(
                keys
                  .filter((k) => k.startsWith("devj-resume-") || k.startsWith("devj-cv-") || k.startsWith("privacy-cv-"))
                  .map((k) => caches.delete(k))
              )
            )
        : Promise.resolve(),
    ])
      .then(() => {
        if (hadController && !sessionStorage.getItem("devj_resume_sw_cleared")) {
          sessionStorage.setItem("devj_resume_sw_cleared", "1");
          window.location.reload();
        }
      })
      .catch(() => {
        // Ignore cleanup failures in restricted contexts.
      });
  }
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<App />} />
        <Route path="*" element={<App />} />
      </Routes>
    </BrowserRouter>
  </StrictMode>
);
