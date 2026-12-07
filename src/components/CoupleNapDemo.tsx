import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import williamArtwork from "../assets/chibi/william-nap.svg?raw";
import marcusArtwork from "../assets/chibi/marcus-nap.svg?raw";
import { ChibiWorld } from "./chibiBehaviour";
import type { Character } from "./chibiBehaviour";
import { createCompanionRenderer } from "./chibiView";
import { setupKissPreview, setupWakePreview } from "./chibiWakePreview";

export default function CoupleNapDemo() {
  const ref = useRef<HTMLDivElement>(null);
  const [previewMode, setPreviewMode] = useState<"wait" | "leave">("wait");
  const [firstAwake, setFirstAwake] = useState<Character>("william");
  const [marcusSide, setMarcusSide] = useState<"left" | "right">(() =>
    new URLSearchParams(window.location.search).get("marcusSide") === "right" ? "right" : "left");
  const [replay, setReplay] = useState(0);
  const requestedPreview = import.meta.env.DEV ? new URLSearchParams(window.location.search).get("chibiPreview") : null;
  const showWakePreview = requestedPreview === "wake";
  const showKissPreview = requestedPreview === "kiss";
  const showPreview = showWakePreview || showKissPreview;

  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    const elements = {
      william: root.querySelector<HTMLDivElement>('[data-character="william"]')!,
      marcus: root.querySelector<HTMLDivElement>('[data-character="marcus"]')!,
    };
    const motion = window.matchMedia("(prefers-reduced-motion: no-preference)");
    const world = new ChibiWorld(window.innerWidth, elements.william.getBoundingClientRect().width, Math.random,
      showWakePreview ? { wakeStayChance: previewMode === "wait" ? 1 : 0 } : {});
    if (showWakePreview) setupWakePreview(world, firstAwake, marcusSide);
    if (showKissPreview) setupKissPreview(world, marcusSide);
    let frame = 0;
    let previousTime = 0;
    const render = createCompanionRenderer(root, world);
    const tick = (now: number) => {
      // Freeze hidden tabs; never fast-forward missed stories on return.
      if (previousTime) {
        const dt = Math.min(.1, (now - previousTime) / 1000);
        world.step(dt);
        if (showKissPreview && !world.event) setupKissPreview(world, marcusSide);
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
  }, [showWakePreview, showKissPreview, previewMode, firstAwake, marcusSide, replay]);

  const normalUrl = new URL(window.location.href);
  normalUrl.searchParams.delete("chibiPreview");
  normalUrl.searchParams.delete("marcusSide");

  return (
    <>
    <div ref={ref} className="nap-companions" data-preview={showPreview ? requestedPreview : undefined} aria-hidden="true">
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
    {showPreview && createPortal(
      <section className="chibi-wake-preview" aria-label={showKissPreview ? "Kiss preview controls" : "Wake-up preview controls"}>
        <strong>{showKissPreview ? "Kiss preview" : "Wake-up preview"}</strong>
        <p>{showKissPreview ? "The current kiss animation repeats every 8 seconds. Switch sides to compare the head tilts." : "The first wakes after 3 seconds; his partner wakes after 17. The short-sit choice includes a little glance before leaving."}</p>
        {showWakePreview && <label>
          First awake
          <select aria-label="First awake" value={firstAwake} onChange={(event) => setFirstAwake(event.target.value as Character)}>
            <option value="william">William</option>
            <option value="marcus">Marcus</option>
          </select>
        </label>}
        <label>
          Marcus’s side
          <select aria-label="Marcus’s side" value={marcusSide} onChange={(event) => setMarcusSide(event.target.value as "left" | "right")}>
            <option value="left">Screen left</option>
            <option value="right">Screen right (William’s left)</option>
          </select>
        </label>
        {showWakePreview && <div className="chibi-wake-preview__choices">
          <button type="button" aria-pressed={previewMode === "wait"} onClick={() => { setPreviewMode("wait"); setReplay((value) => value + 1); }}>Wait for partner</button>
          <button type="button" aria-pressed={previewMode === "leave"} onClick={() => { setPreviewMode("leave"); setReplay((value) => value + 1); }}>Leave after 2–3s</button>
        </div>}
        <div className="chibi-wake-preview__choices">
          <button type="button" onClick={() => setReplay((value) => value + 1)}>Replay</button>
          <a href={normalUrl.href}>Exit preview</a>
        </div>
      </section>, document.body,
    )}
    </>
  );
}
