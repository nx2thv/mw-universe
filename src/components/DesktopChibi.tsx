import { useEffect, useRef } from "react";
import standingArtwork from "../assets/chibi/desktop-standing.svg?raw";
import "./desktop-chibi.css";

export default function DesktopChibi() {
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    const activeViewport = window.matchMedia(
      "(min-width: 901px) and (prefers-reduced-motion: no-preference)",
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
      kiss(true);
    };

    syncActivity();
    activeViewport.addEventListener("change", syncActivity);
    document.addEventListener("visibilitychange", syncActivity);
    return () => {
      reset();
      activeViewport.removeEventListener("change", syncActivity);
      document.removeEventListener("visibilitychange", syncActivity);
    };
  }, []);

  return (
    <div ref={rootRef} className="desktop-chibi" aria-hidden="true">
      <div
        className="desktop-chibi__art"
        // Trusted local artwork; inline groups let eyes move independently.
        dangerouslySetInnerHTML={{ __html: standingArtwork }}
      />
    </div>
  );
}
