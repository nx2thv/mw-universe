import { useEffect, useRef } from "react";
import williamArtwork from "../assets/chibi/william-nap.svg?raw";
import marcusArtwork from "../assets/chibi/marcus-nap.svg?raw";
import { ChibiWorld } from "./chibiBehaviour";
import { createCompanionRenderer } from "./chibiView";

export default function CoupleNapDemo() {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    const elements = {
      william: root.querySelector<HTMLDivElement>('[data-character="william"]')!,
      marcus: root.querySelector<HTMLDivElement>('[data-character="marcus"]')!,
    };
    const motion = window.matchMedia("(prefers-reduced-motion: no-preference)");
    const world = new ChibiWorld(window.innerWidth, elements.william.getBoundingClientRect().width);
    let frame = 0;
    let previousTime = 0;
    const render = createCompanionRenderer(root, world);
    const tick = (now: number) => {
      // Freeze hidden tabs; never fast-forward missed stories on return.
      if (previousTime) {
        const dt = Math.min(.1, (now - previousTime) / 1000);
        world.step(dt);
      }
      previousTime = now;
      render();
      frame = window.requestAnimationFrame(tick);
    };
    const syncActivity = () => {
      window.cancelAnimationFrame(frame);
      previousTime = 0;
      root.dataset.paused = String(document.hidden || !motion.matches);
      if (!document.hidden && motion.matches) frame = window.requestAnimationFrame(tick);
    };
    const resize = () => {
      world.resize(window.innerWidth, elements.william.getBoundingClientRect().width);
      render();
    };
    render();
    syncActivity();
    motion.addEventListener("change", syncActivity);
    document.addEventListener("visibilitychange", syncActivity);
    window.addEventListener("resize", resize);
    return () => {
      window.cancelAnimationFrame(frame);
      motion.removeEventListener("change", syncActivity);
      document.removeEventListener("visibilitychange", syncActivity);
      window.removeEventListener("resize", resize);
    };
  }, []);

  return (
    <div ref={ref} className="nap-companions" aria-hidden="true">
      {([['william', williamArtwork], ['marcus', marcusArtwork]] as const).map(([name, artwork]) => (
        <div key={name} className="william-nap-demo nap-sprite" data-character={name} data-stage="standing">
          <div className="william-nap-demo__sprite" dangerouslySetInnerHTML={{ __html: artwork }} />
          <span className="william-nap-demo__z">z</span>
          <span className="william-nap-demo__z">z</span>
          <span className="william-nap-demo__z">z</span>
          {name === "william" && <span className="chibi-couple-heart">♥</span>}
        </div>
      ))}
    </div>
  );
}
