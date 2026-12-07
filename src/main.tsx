import React from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import AppRouter from "./router/AppRouter";
import CoupleNapDemo from "./components/CoupleNapDemo";
import DesktopChibi from "./components/DesktopChibi";
import "./components/desktop-chibi.css";

const previewKind = import.meta.env.DEV ? new URLSearchParams(window.location.search).get("chibiPreview") : null;
const chibiPreview = ["wake", "kiss", "life"].includes(previewKind ?? "");

createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    {chibiPreview ? (
      <main style={{ minHeight: "100dvh", background: "#080706" }}>
        {previewKind === "life" ? <>
          <p style={{ padding: "1.25rem", color: "#f2e5d5", font: "14px/1.5 system-ui" }}>
            Normal life preview — wander, play, and nap. <a href="/">Back to website</a>
          </p>
          <DesktopChibi />
        </> : <div className="desktop-chibi chibi-preview-stage" data-nap-demo="true">
          <CoupleNapDemo />
        </div>}
      </main>
    ) : <AppRouter />}
  </React.StrictMode>
);
