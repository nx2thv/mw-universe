import { useEffect, useRef } from "react";
import artwork from "../assets/chibi/william-nap.svg?raw";

// Deliberately short demo timings: walking → sitting → sleepy → nap → waking.
// All changes use the exported poses; the heads and clothing stay intact.
export default function WilliamNapDemo() {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    const motion = window.matchMedia("(prefers-reduced-motion: no-preference)");
    const timers = new Set<number>();
    let blinkTimer = 0;
    const setStage = (stage: string) => { root.dataset.stage = stage; };
    const later = (callback: () => void, ms: number) => {
      const timer = window.setTimeout(() => {
        timers.delete(timer);
        callback();
      }, ms);
      timers.add(timer);
    };
    const reset = () => {
      timers.forEach((timer) => window.clearTimeout(timer));
      timers.clear();
      window.clearTimeout(blinkTimer);
      delete root.dataset.blink;
      root.style.removeProperty("--nap-lid");
      root.style.removeProperty("--nap-blink-time");
      setStage("standing");
    };
    const blink = () => {
      blinkTimer = window.setTimeout(() => {
        root.dataset.blink = "true";
        blinkTimer = window.setTimeout(() => {
          delete root.dataset.blink;
          blink();
        }, 100);
      }, 2800 + Math.random() * 2200);
    };
    const eyelids = (openness: number, duration: number) => {
      root.style.setProperty("--nap-blink-time", `${duration}ms`);
      root.style.setProperty("--nap-lid", String(openness));
    };
    const driftOff = () => {
      window.clearTimeout(blinkTimer);
      delete root.dataset.blink;
      setStage("sitting");
      // Each blink reopens a little less. Swap to the sleepy artwork while
      // the lids are shut, then give him two much slower sleepy blinks.
      later(() => { eyelids(.04, 140); }, 900);
      later(() => { eyelids(.85, 190); }, 1100);
      later(() => { eyelids(.04, 200); }, 2000);
      later(() => { eyelids(.65, 330); }, 2310);
      later(() => { eyelids(.04, 300); }, 3500);
      later(() => { setStage("sleepy"); }, 3920);
      later(() => { eyelids(1, 650); }, 4070);
      later(() => { eyelids(.04, 500); }, 5600);
      later(() => { eyelids(.8, 750); }, 6320);
      later(() => { eyelids(.04, 650); }, 8000);
      later(() => { eyelids(.6, 900); }, 8900);
      later(() => {
        setStage("dozing");
        eyelids(.04, 1000);
      }, 10800);
      later(() => { setStage("asleep"); }, 13200);
      later(() => {
        eyelids(1, 700);
        setStage("waking");
        later(() => {
          setStage("awake");
          blink();
          later(() => { setStage("standing-away"); }, 3500);
        }, 1600);
      }, 29200);
    };
    const start = () => {
      reset();
      if (!motion.matches || document.hidden) return;
      blink();
      later(() => {
        const distance = Math.max(0, window.innerWidth - 40 - root.getBoundingClientRect().width);
        const travelTime = Math.min(24000, Math.max(8000, distance / 55 * 1000));
        root.style.setProperty("--nap-travel-time", `${travelTime}ms`);
        setStage("walking");
        later(() => {
          setStage("arrived");
          later(driftOff, 1000);
        }, travelTime);
      }, 3000);
    };
    start();
    motion.addEventListener("change", start);
    document.addEventListener("visibilitychange", start);
    return () => {
      reset();
      motion.removeEventListener("change", start);
      document.removeEventListener("visibilitychange", start);
    };
  }, []);

  return (
    <div ref={ref} className="william-nap-demo" data-stage="standing" aria-hidden="true">
      <div className="william-nap-demo__sprite" dangerouslySetInnerHTML={{ __html: artwork }} />
      <span className="william-nap-demo__z">z</span>
      <span className="william-nap-demo__z">z</span>
      <span className="william-nap-demo__z">z</span>
    </div>
  );
}
