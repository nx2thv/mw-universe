import { useEffect, useRef } from "react";
import CoupleNapDemo from "./CoupleNapDemo";
import "./desktop-chibi.css";

export default function DesktopChibi() {
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const viewport = window.visualViewport;
    let frame = 0;
    const updatePosition = () => {
      frame = 0;
      // Keep the same world across rotations and breakpoint changes. Only its
      // size/bounds and the visible bottom edge need to move.
      const bottom = viewport
        ? Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop)
        : 0;
      root.style.setProperty("--chibi-viewport-bottom", `${bottom}px`);
      const editing = document.activeElement?.matches("input, textarea, select, [contenteditable='true']");
      root.toggleAttribute("data-viewport-obscured", Boolean(editing || (viewport && viewport.scale > 1.05)));
    };
    const scheduleUpdate = () => {
      if (!frame) frame = window.requestAnimationFrame(updatePosition);
    };
    updatePosition();
    viewport?.addEventListener("resize", scheduleUpdate);
    viewport?.addEventListener("scroll", scheduleUpdate);
    window.addEventListener("resize", scheduleUpdate);
    document.addEventListener("focusin", scheduleUpdate);
    document.addEventListener("focusout", scheduleUpdate);
    return () => {
      window.cancelAnimationFrame(frame);
      viewport?.removeEventListener("resize", scheduleUpdate);
      viewport?.removeEventListener("scroll", scheduleUpdate);
      window.removeEventListener("resize", scheduleUpdate);
      document.removeEventListener("focusin", scheduleUpdate);
      document.removeEventListener("focusout", scheduleUpdate);
    };
  }, []);

  return (
    <div ref={rootRef} className="desktop-chibi" data-nap-demo="true" aria-hidden="true">
      <CoupleNapDemo />
    </div>
  );
}
