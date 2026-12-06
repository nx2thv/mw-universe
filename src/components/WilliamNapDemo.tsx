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
    let timer = 0;
    let blinkTimer = 0;
    const setStage = (stage: string) => { root.dataset.stage = stage; };
    const later = (callback: () => void, ms: number) => {
      timer = window.setTimeout(callback, ms);
    };
    const reset = () => {
      window.clearTimeout(timer);
      window.clearTimeout(blinkTimer);
      delete root.dataset.blink;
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
          later(() => {
            setStage("sitting");
            later(() => {
              setStage("sleepy");
              later(() => {
                setStage("asleep");
                later(() => {
                  setStage("waking");
                  later(() => {
                    setStage("awake");
                    later(() => { setStage("standing-away"); }, 3500);
                  }, 1400);
                }, 16000);
              }, 3000);
            }, 4000);
          }, 1000);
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
    </div>
  );
}
