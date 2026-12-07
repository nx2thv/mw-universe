import type { ChibiWorld } from "./chibiBehaviour";

const slowBlinks = [
  [0, .8, 450], [.9, .04, 200], [1.2, .75, 500],
  [2.6, .04, 350], [3.2, 1, 650], [4.8, .04, 500],
  [5.6, .65, 750], [7, .04, 900],
];

export function createCompanionRenderer(root: HTMLDivElement, world: ChibiWorld) {
  const elements = {
    william: root.querySelector<HTMLDivElement>('[data-character="william"]')!,
    marcus: root.querySelector<HTMLDivElement>('[data-character="marcus"]')!,
  };
  const data = (element: HTMLElement, name: string, value: string) => {
    if (value) {
      if (element.dataset[name] !== value) element.dataset[name] = value;
    } else if (name in element.dataset) delete element.dataset[name];
  };
  const style = (element: HTMLElement, name: string, value: string) => {
    if (element.style.getPropertyValue(name) !== value) element.style.setProperty(name, value);
  };

  const render = () => {
    const event = world.event;
    const active = event !== null && event.time >= 1.2 && event.time < event.duration - 1.2;
    data(root, "interaction", event?.kind ?? "");
    data(root, "heart", event?.kind === "kiss" && event.time >= 2.2 && event.time < 4.4 ? "true" : "");
    const together = world.restingTogether();
    const sleeping = Object.values(world.actors).some((actor) => actor.state === "asleep");
    for (const actor of Object.values(world.actors)) {
      const element = elements[actor.name];
      const partner = world.partner(actor);
      const side = partner.x > actor.x ? 1 : -1;
      const action = actor.state === "solo" ? actor.soloAction : "";
      const wakeGlance = actor.state === "awake" && !actor.waitForPartner
        && together && partner.state === "asleep"
        && actor.stateTime >= .4 && actor.stateTime < 1.7;
      let look = 0;
      let angle = 0;
      let lid = actor.blinkFor > 0 ? .04 : 1;
      let blinkTime = 140;
      if (action === "look") {
        const section = Math.min(3, Math.floor(actor.stateTime / actor.soloDuration * 4));
        look = [-2, 0, 2, 0][section];
        angle = look * (actor.name === "william" ? 1.2 : .6);
      }
      if (actor.state === "noticing") look = side * 2;
      if (wakeGlance) { look = side * 2.8; angle = side * 11; }
      if (actor.state === "sleepy") {
        const step = [...slowBlinks].reverse().find(([time]) => actor.stateTime >= time)!;
        lid = step[1];
        blinkTime = step[2];
      }
      if (actor.state === "dozing") { lid = .04; blinkTime = 1000; }
      if (actor.state === "waking") { lid = 1; blinkTime = 700; }
      if (active && event?.kind === "lean") angle = side * 8;
      if (active && event?.kind === "kiss") {
        // A hair kiss tilts both heads the same way, unlike the head bonk.
        angle = (world.actors.marcus.x < world.actors.william.x ? 1 : -1) * 10;
      }
      const poking = active && event?.kind === "poke";
      const pokeTime = event?.time ?? 0;
      const pokeExtended = poking && ((pokeTime >= 2 && pokeTime < 2.45) || (pokeTime >= 3.25 && pokeTime < 3.7));
      if (poking) look = side * 2;
      if (poking && actor.name === "marcus" && pokeTime >= 3.7) { lid = .13; angle = -side * 3; }
      const standing = ["idle", "solo", "couple", "noticing"].includes(actor.state);
      data(element, "stage", standing ? (event && event.time < 1.2 ? "walking" : "standing") : actor.state);
      data(element, "state", actor.state);
      data(element, "waiting", actor.waitForPartner ? "partner" : "");
      data(element, "wakeGlance", wakeGlance ? "true" : "");
      data(element, "action", action);
      data(element, "partnerSide", side > 0 ? "right" : "left");
      data(element, "cuddling", together && sleeping ? "true" : "");
      data(element, "looking", actor.state === "noticing" || wakeGlance ? "partner" : "");
      data(element, "softEyes", active && event?.kind === "lean" ? "true" : "");
      data(element, "kissFace", active && event?.kind === "kiss" ? "true" : "");
      data(element, "poke", poking && actor.name === "william" ? (pokeExtended ? "out" : "ready") : "");
      data(element, "tiredness", actor.tiredness.toFixed(1));
      style(element, "--nap-x", `${actor.x.toFixed(2)}px`);
      style(element, "--nap-travel-time", "0ms");
      style(element, "--nap-sleep-lean", `${together ? side * 8 : actor.name === "william" ? -8 : 7}deg`);
      style(element, "--nap-lid", String(lid));
      style(element, "--nap-blink-time", `${blinkTime}ms`);
      style(element, "--nap-look-x", `${look}px`);
      style(element, "--chibi-head-angle", `${angle}deg`);
    }
  };

  return render;
}
