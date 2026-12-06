import { useEffect, useRef, useSyncExternalStore } from "react";
import standingArtwork from "../assets/chibi/desktop-standing.svg?raw";
import mobileArtwork from "../assets/chibi/mobile-standing.svg?raw";
import WilliamNapDemo from "./WilliamNapDemo";
import "./desktop-chibi.css";

const desktopQuery = "(min-width: 901px)";
function subscribeViewport(onChange: () => void) {
  const query = window.matchMedia(desktopQuery);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}
const isDesktopViewport = () => window.matchMedia(desktopQuery).matches;

export default function DesktopChibi() {
  const rootRef = useRef<HTMLDivElement>(null);
  const isDesktop = useSyncExternalStore(subscribeViewport, isDesktopViewport, () => true);

  useEffect(() => {
    const root = rootRef.current;
    if (!root || isDesktop) return;
    const viewport = window.visualViewport;
    let frame = 0;
    const updatePosition = () => {
      frame = 0;
      // Fixed positioning follows the layout viewport. Compensate when the
      // visible viewport is shorter, without guessing browser toolbar heights.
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
      root.style.removeProperty("--chibi-viewport-bottom");
      root.removeAttribute("data-viewport-obscured");
    };
  }, [isDesktop]);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    const activeViewport = window.matchMedia(
      "(prefers-reduced-motion: no-preference)",
    );
    const timers = new Set<number>();
    const between = (min: number, max: number) => min + Math.random() * (max - min);
    const later = (callback: () => void, delay: number) => {
      const timer = window.setTimeout(() => {
        timers.delete(timer);
        callback();
      }, delay);
      timers.add(timer);
    };
    const reset = () => {
      timers.forEach((timer) => window.clearTimeout(timer));
      timers.clear();
      delete root.dataset.marcusBlink;
      delete root.dataset.williamBlink;
      delete root.dataset.looking;
      delete root.dataset.kiss;
    };
    const blink = (character: "marcus" | "william") => {
      later(() => {
        if (root.dataset.kiss) {
          blink(character);
          return;
        }
        root.dataset[`${character}Blink`] = "true";
        later(() => {
          delete root.dataset[`${character}Blink`];
          blink(character);
        }, 90);
      }, between(2600, 6500));
    };
    const glance = () => {
      later(() => {
        if (root.dataset.kiss) {
          glance();
          return;
        }
        root.dataset.looking = Math.random() < 0.5 ? "marcus" : "william";
        later(() => {
          delete root.dataset.looking;
          glance();
        }, between(1400, 2600));
      }, between(4500, 10000));
    };
    const kiss = (first = false) => {
      later(() => {
        delete root.dataset.looking;
        delete root.dataset.marcusBlink;
        delete root.dataset.williamBlink;
        root.dataset.kiss = "approach";
        later(() => { root.dataset.kiss = "lean"; }, 950);
        later(() => { root.dataset.kiss = "kiss"; }, 1700);
        later(() => { root.dataset.kiss = "return"; }, 3400);
        later(() => { root.dataset.kiss = "retreat"; }, 4200);
        later(() => {
          delete root.dataset.kiss;
          kiss();
        }, 5150);
      }, first ? between(8000, 12000) : between(18000, 30000));
    };
    const syncActivity = () => {
      reset();
      if (!activeViewport.matches || document.hidden) return;
      blink("marcus");
      blink("william");
      glance();
      // Desktop is testing William's solo nap. Keep the mobile kiss loop intact.
      if (!isDesktop) kiss(true);
    };

    syncActivity();
    activeViewport.addEventListener("change", syncActivity);
    document.addEventListener("visibilitychange", syncActivity);
    return () => {
      reset();
      activeViewport.removeEventListener("change", syncActivity);
      document.removeEventListener("visibilitychange", syncActivity);
    };
  }, [isDesktop]);

  return (
    <div ref={rootRef} className={isDesktop ? "desktop-chibi" : "mobile-chibi"} data-nap-demo={isDesktop ? "true" : undefined} aria-hidden="true">
      <div
        className="desktop-chibi__art"
        // Trusted local artwork; inline groups let eyes move independently.
        dangerouslySetInnerHTML={{ __html: isDesktop ? standingArtwork : mobileArtwork }}
      />
      {isDesktop && <WilliamNapDemo />}
    </div>
  );
}
