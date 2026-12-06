import { useEffect, useRef } from "react";
import williamArtwork from "../assets/chibi/william-nap.svg?raw";
import marcusArtwork from "../assets/chibi/marcus-nap.svg?raw";
import { chooseSleepSide } from "./napGeometry";

type Actor = { element: HTMLDivElement; blinkTimer?: number };

export default function CoupleNapDemo() {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    const william: Actor = { element: root.querySelector('[data-character="william"]')! };
    const marcus: Actor = { element: root.querySelector('[data-character="marcus"]')! };
    const actors = [william, marcus];
    const motion = window.matchMedia("(prefers-reduced-motion: no-preference)");
    const timers = new Set<number>();
    let viewportWidth = window.innerWidth;
    const later = (callback: () => void, ms: number) => {
      const timer = window.setTimeout(() => { timers.delete(timer); callback(); }, ms);
      timers.add(timer);
      return timer;
    };
    const stage = (actor: Actor, value: string) => { actor.element.dataset.stage = value; };
    const lids = (actor: Actor, openness: number, duration: number) => {
      actor.element.style.setProperty("--nap-blink-time", `${duration}ms`);
      actor.element.style.setProperty("--nap-lid", String(openness));
    };
    const stopBlink = (actor: Actor) => {
      if (actor.blinkTimer !== undefined) {
        window.clearTimeout(actor.blinkTimer);
        timers.delete(actor.blinkTimer);
      }
      delete actor.element.dataset.blink;
    };
    const blink = (actor: Actor) => {
      actor.blinkTimer = later(() => {
        actor.element.dataset.blink = "true";
        actor.blinkTimer = later(() => {
          delete actor.element.dataset.blink;
          blink(actor);
        }, 100);
      }, 2400 + Math.random() * 2400);
    };
    const move = (actor: Actor, x: number, onArrival: () => void) => {
      const distance = Math.abs(actor.element.getBoundingClientRect().left - x);
      const duration = Math.max(900, Math.min(22000, distance / 65 * 1000));
      actor.element.style.setProperty("--nap-travel-time", `${duration}ms`);
      stage(actor, "walking");
      actor.element.style.setProperty("--nap-x", `${x}px`);
      later(() => { stage(actor, "arrived"); onArrival(); }, duration);
    };
    const driftOff = (actor: Actor, onAsleep: () => void) => {
      stopBlink(actor);
      stage(actor, "sitting");
      const steps: [number, number, number][] = [
        [900, .04, 140], [1100, .85, 190],
        [2000, .04, 200], [2310, .65, 330],
        [3500, .04, 300], [4070, 1, 650],
        [5600, .04, 500], [6320, .8, 750],
        [8000, .04, 650], [8900, .6, 900],
      ];
      steps.forEach(([at, openness, duration]) => later(() => lids(actor, openness, duration), at));
      later(() => stage(actor, "sleepy"), 3920);
      later(() => { stage(actor, "dozing"); lids(actor, .04, 1000); }, 10800);
      later(() => { stage(actor, "asleep"); onAsleep(); }, 13200);
    };
    const wake = (actor: Actor, onStanding: () => void) => {
      lids(actor, 1, 700);
      stage(actor, "waking");
      later(() => {
        stage(actor, "awake");
        blink(actor);
        later(() => {
          delete actor.element.dataset.cuddling;
          stage(actor, "standing-away");
          onStanding();
        }, 4000);
      }, actor === marcus ? 2600 : 1600);
    };
    const joinSleepingWilliam = () => {
      const width = william.element.getBoundingClientRect().width;
      const target = chooseSleepSide(
        william.element.getBoundingClientRect().left,
        marcus.element.getBoundingClientRect().left,
        width,
        window.innerWidth,
      );
      marcus.element.style.setProperty("--nap-sleep-lean", `${target.visitorLean}deg`);
      marcus.element.dataset.partnerSide = target.partnerSide;
      move(marcus, target.visitorX, () => {
        // Pause standing and look down before taking the seat.
        marcus.element.dataset.looking = "partner";
        marcus.element.style.setProperty("--nap-look-x", target.visitorLean > 0 ? "2px" : "-2px");
        later(() => {
          stage(marcus, "sitting");
          later(() => {
            delete marcus.element.dataset.looking;
            // Stay awake beside him first. They don't decide to sleep together.
            driftOff(marcus, () => {
              william.element.style.setProperty("--nap-sleep-lean", `${target.sleeperLean}deg`);
              marcus.element.style.setProperty("--nap-sleep-lean", `${target.visitorLean}deg`);
              actors.forEach((actor) => { actor.element.dataset.cuddling = "true"; });
              root.dataset.couple = "asleep";
              later(() => wake(william, () => {
                delete root.dataset.couple;
                delete marcus.element.dataset.cuddling;
                later(() => wake(marcus, () => {}), 10000);
              }), 20000);
            });
          }, 6000);
        }, 2200);
      });
    };
    const reset = () => {
      timers.forEach((timer) => window.clearTimeout(timer));
      timers.clear();
      delete root.dataset.couple;
      actors.forEach((actor) => {
        stopBlink(actor);
        delete actor.element.dataset.looking;
        delete actor.element.dataset.cuddling;
        delete actor.element.dataset.partnerSide;
        actor.element.style.removeProperty("--nap-lid");
        actor.element.style.removeProperty("--nap-blink-time");
        actor.element.style.removeProperty("--nap-sleep-lean");
        stage(actor, "standing");
      });
    };
    const start = () => {
      reset();
      const width = william.element.getBoundingClientRect().width;
      const scale = width / 104;
      william.element.style.setProperty("--nap-x", `${window.innerWidth - 20 - width + 7 * scale}px`);
      marcus.element.style.setProperty("--nap-x", `${window.innerWidth - 20 - 237 * scale}px`);
      if (!motion.matches || document.hidden) return;
      actors.forEach(blink);
      later(() => move(william, 20, () => later(() => driftOff(william, joinSleepingWilliam), 1000)), 3000);
      // Marcus has his own wander while William is getting tired elsewhere.
      later(() => move(marcus, window.innerWidth * .58, () => {}), 6500);
    };
    start();
    const resize = () => {
      // Reflow the sprites without resetting their expressions or sleep timers.
      if (window.innerWidth === viewportWidth) return;
      viewportWidth = window.innerWidth;
      const width = william.element.getBoundingClientRect().width;
      const maxX = window.innerWidth - 20 - width;
      actors.forEach((actor) => {
        const x = Number.parseFloat(actor.element.style.getPropertyValue("--nap-x"));
        actor.element.style.setProperty("--nap-x", `${Math.max(20, Math.min(maxX, x))}px`);
      });
      if (root.dataset.couple) {
        const target = chooseSleepSide(
          Number.parseFloat(william.element.style.getPropertyValue("--nap-x")),
          Number.parseFloat(marcus.element.style.getPropertyValue("--nap-x")),
          width,
          window.innerWidth,
        );
        marcus.element.style.setProperty("--nap-x", `${target.visitorX}px`);
        william.element.style.setProperty("--nap-sleep-lean", `${target.sleeperLean}deg`);
        marcus.element.style.setProperty("--nap-sleep-lean", `${target.visitorLean}deg`);
        marcus.element.dataset.partnerSide = target.partnerSide;
      }
    };
    motion.addEventListener("change", start);
    document.addEventListener("visibilitychange", start);
    window.addEventListener("resize", resize);
    return () => {
      reset();
      motion.removeEventListener("change", start);
      document.removeEventListener("visibilitychange", start);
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
        </div>
      ))}
    </div>
  );
}
