import assert from "node:assert/strict";
import test from "node:test";
import { registerHooks } from "node:module";
import { readFileSync } from "node:fs";

// Node's native TypeScript loader needs the extension Vite normally supplies.
const hook = registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "./napGeometry") return nextResolve("./napGeometry.ts", context);
    return nextResolve(specifier, context);
  },
});
const { ChibiWorld, sleepChance } = await import("../src/components/chibiBehaviour.ts");
const { createCompanionRenderer } = await import("../src/components/chibiView.ts");
hook.deregister();

function randomSeed(seed) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function fixture(random = () => 0) {
  const world = new ChibiWorld(1440, 64, random);
  Object.assign(world.actors.william, { x: 760, targetX: 760, cooldown: 0, decisionIn: 1000 });
  Object.assign(world.actors.marcus, { x: 1200, targetX: 1200, cooldown: 0, decisionIn: 1000 });
  return world;
}

function sleeping(actor, duration = 45) {
  Object.assign(actor, { state: "asleep", stateTime: 0, tiredness: 18, sleepFatigue: 18, sleepDuration: duration });
}

test("both inline artworks resolve their own references without duplicate IDs", () => {
  const allIds = new Set();
  for (const name of ["william", "marcus"]) {
    const svg = readFileSync(new URL(`../src/assets/chibi/${name}-nap.svg`, import.meta.url), "utf8");
    const ids = [...svg.matchAll(/\bid="([^"]+)"/g)].map((match) => match[1]);
    for (const id of ids) {
      assert.ok(!allIds.has(id), `duplicate ${id}`);
      allIds.add(id);
    }
    const references = [...svg.matchAll(/(?:href="#|url\(#)([^"\)]+)/g)].map((match) => match[1]);
    for (const reference of references) assert.ok(ids.includes(reference), `missing ${reference}`);
  }
});

test("the corrected shoulder contour and arm survive rig generation without blur", () => {
  const standing = readFileSync(new URL("../src/assets/chibi/desktop-standing.svg", import.meta.url), "utf8");
  const nap = readFileSync(new URL("../src/assets/chibi/william-nap.svg", import.meta.url), "utf8");
  const pathD = (svg, id) => {
    const tag = svg.match(new RegExp(`<path\\b[^>]*id="${id}"[^>]*>`))?.[0];
    assert.ok(tag, `missing ${id}`);
    return tag.match(/\sd="([^"]+)"/)[1];
  };
  const corrected = pathD(standing, "william-exposed-shoulders-shape");
  for (const side of ["left", "center", "right"]) {
    assert.equal(pathD(nap, `nap-standing-${side}-william-exposed-shoulders-shape`), corrected);
  }
  assert.equal(pathD(nap, "nap-standing-william-arm-right-shape"), pathD(standing, "william-arm-right-shape"));
  assert.ok(!nap.includes("feGaussianBlur"));
});

test("head bonk uses opposite tilts and soft eyes; hearts belong only to kisses", () => {
  const element = () => {
    const values = new Map();
    return { dataset: {}, style: { getPropertyValue: (key) => values.get(key), setProperty: (key, value) => values.set(key, value) } };
  };
  const world = fixture();
  world.actors.marcus.x = 840;
  const elements = { william: element(), marcus: element() };
  const root = { ...element(), querySelector: (selector) => elements[selector.includes("william") ? "william" : "marcus"] };
  const render = createCompanionRenderer(root, world);
  assert.ok(world.startCouple("lean"));
  world.step(3);
  render();
  assert.ok(parseFloat(elements.william.style.getPropertyValue("--chibi-head-angle")) * parseFloat(elements.marcus.style.getPropertyValue("--chibi-head-angle")) < 0);
  for (const actor of Object.values(elements)) {
    assert.equal(actor.dataset.softEyes, "true");
    assert.equal(actor.dataset.kissFace, undefined);
  }
  assert.equal(root.dataset.heart, undefined);
  world.event.kind = "kiss";
  render();
  assert.equal(root.dataset.heart, "true");
  assert.equal(elements.william.dataset.kissFace, "true");
  assert.equal(elements.william.dataset.softEyes, undefined);
  world.event.kind = "poke";
  render();
  assert.equal(root.dataset.heart, undefined);
});

test("solo sleep rolls start only at 15 fatigue, with a sleeping-partner bonus", () => {
  assert.equal(sleepChance(0), 0);
  assert.equal(sleepChance(9), 0);
  assert.equal(sleepChance(14), 0);
  assert.ok(sleepChance(15) > 0 && sleepChance(15) < 1);
  assert.ok(sleepChance(17) < sleepChance(22));
  assert.ok(sleepChance(11, true) > sleepChance(11));
  assert.ok(sleepChance(35) < 1);
});

test("couple events require proximity and lock both actors until finished", () => {
  const world = fixture();
  assert.equal(world.startCouple("kiss"), false);
  assert.equal(world.actors.william.x, 760);
  world.actors.marcus.x = 840;
  assert.equal(world.startCouple("lean"), true);
  assert.equal(world.actors.marcus.state, "couple");
  assert.equal(world.actors.william.state, "couple");
  world.step(1.3);
  assert.ok(world.distance() < 64);
  assert.equal(world.startCouple("poke"), false);
  world.step(15);
  assert.equal(world.event, null);
  assert.ok(world.actors.marcus.cooldown > 0);
  assert.equal(world.startCouple("poke"), false);
});

test("a fresh visitor joins a sleeping partner and remains awake first", () => {
  const world = fixture();
  const { william, marcus } = world.actors;
  sleeping(william);
  Object.assign(marcus, { x: 840, targetX: 1000, state: "walking", tiredness: 0 });
  world.step(.1);
  assert.equal(marcus.state, "noticing");
  world.step(7);
  assert.equal(marcus.state, "sitting");
  assert.equal(william.state, "asleep");
  assert.ok(world.restingTogether());
});

test("an exhausted visitor dozes sooner than a fresh visitor", () => {
  const prepare = (fatigue) => {
    const world = fixture();
    sleeping(world.actors.william);
    Object.assign(world.actors.marcus, { x: 840, targetX: 1000, state: "walking", tiredness: fatigue });
    return world;
  };
  const fresh = prepare(0);
  const tired = prepare(20);
  fresh.step(8);
  tired.step(8);
  assert.equal(fresh.actors.marcus.state, "sitting");
  assert.equal(tired.actors.marcus.state, "sleepy");
});

test("the pass outcome can leave a sleeping partner undisturbed", () => {
  const world = fixture(() => .99);
  sleeping(world.actors.william);
  Object.assign(world.actors.marcus, { x: 840, targetX: 1100, state: "walking" });
  world.step(.1);
  assert.equal(world.actors.marcus.state, "walking");
  assert.equal(world.actors.william.state, "asleep");
});

test("joining is cancelled if the sleeper wakes before arrival", () => {
  const world = fixture();
  sleeping(world.actors.william, .4);
  Object.assign(world.actors.marcus, { state: "walking", walkPurpose: "join", x: 1000, targetX: 797 });
  world.step(1);
  assert.equal(world.actors.william.state, "waking");
  assert.equal(world.actors.marcus.state, "idle");
});

test("sleep recovers fatigue gradually and waking does not wake the partner", () => {
  const world = fixture();
  sleeping(world.actors.william, 30);
  sleeping(world.actors.marcus, 55);
  world.actors.marcus.x = 797;
  world.step(15);
  assert.ok(world.actors.william.tiredness > 8 && world.actors.william.tiredness < 10);
  world.step(16);
  assert.equal(world.actors.william.state, "waking");
  assert.equal(world.actors.william.tiredness, 0);
  assert.equal(world.actors.marcus.state, "asleep");
  assert.ok(world.actors.marcus.tiredness > 0);
});

test("resizing preserves shared seating and independent sleep clocks", () => {
  const world = fixture();
  sleeping(world.actors.william, 30);
  sleeping(world.actors.marcus, 55);
  world.actors.william.x = 1200;
  world.actors.marcus.x = 1237;
  world.step(5);
  world.resize(920, 58);
  assert.ok(world.restingTogether());
  assert.ok(world.actors.marcus.x <= 842);
  assert.ok(Math.abs(world.actors.william.stateTime - 5) < .001);
  assert.equal(world.actors.marcus.sleepDuration, 55);
});

test("standing adds no fatigue; short and long walks both cost exactly one", () => {
  const standing = fixture();
  standing.step(90);
  assert.equal(standing.actors.william.tiredness, 0);
  assert.equal(standing.actors.marcus.tiredness, 0);
  for (const distance of [50, 400]) {
    const world = fixture();
    Object.assign(world.actors.william, {
      state: "walking", targetX: 760 + distance, speed: 40,
      cooldown: 1000, encounterCooldown: 1000,
    });
    world.step(11);
    assert.equal(world.actors.william.tiredness, 1);
    assert.equal(world.actors.william.walkDistance, 0);
  }
});

test("completed individual actions cost two; completed couple actions cost three each", () => {
  const world = fixture();
  Object.assign(world.actors.william, { state: "solo", soloDuration: 1 });
  world.step(1.1);
  assert.equal(world.actors.william.tiredness, 2);
  world.actors.marcus.x = 840;
  assert.ok(world.startCouple("poke"));
  world.step(8);
  assert.equal(world.actors.william.tiredness, 5);
  assert.equal(world.actors.marcus.tiredness, 3);
});

test("15 fatigue guarantees a sit, then the sleep roll can sleep or stand", () => {
  for (const roll of [0, .99]) {
    const world = fixture(() => roll);
    const actor = world.actors.william;
    Object.assign(actor, { tiredness: 14, decisionIn: 0 });
    world.step(.1);
    assert.notEqual(actor.state, "sitting");
    Object.assign(actor, { state: "solo", stateTime: 0, soloDuration: .1, tiredness: 13 });
    world.step(.1);
    assert.equal(actor.state, "sitting");
    assert.equal(actor.tiredness, 15);
    world.step(7.1);
    if (roll === 0) assert.equal(actor.state, "sleepy");
    else {
      assert.equal(actor.state, "idle");
      assert.equal(actor.tiredness, 10);
      world.step(.1);
      assert.equal(actor.state, "idle");
    }
  }
});

test("a cancelled couple attempt does not charge the continuing walker", () => {
  const world = fixture();
  Object.assign(world.actors.william, { state: "walking", walkDistance: 20 });
  Object.assign(world.actors.marcus, { state: "walking", x: 840, walkDistance: 20, tiredness: 14 });
  assert.equal(world.startCouple("kiss"), false);
  assert.equal(world.actors.marcus.state, "sitting");
  assert.equal(world.actors.marcus.tiredness, 15);
  assert.equal(world.actors.william.state, "walking");
  assert.equal(world.actors.william.tiredness, 0);
  assert.equal(world.actors.william.walkDistance, 20);
});

test("nap durations are random and never exceed two minutes", () => {
  const durations = new Set();
  for (const roll of [0, .3, .6, .9999]) {
    const world = fixture(() => roll);
    Object.assign(world.actors.william, { state: "dozing", stateTime: 2.39, tiredness: 15 });
    world.step(.02);
    const duration = world.actors.william.sleepDuration;
    assert.equal(world.actors.william.state, "asleep");
    assert.ok(duration >= 30 && duration <= 120);
    durations.add(duration);
    world.step(duration + .1);
    assert.equal(world.actors.william.state, "waking");
  }
  assert.equal(durations.size, 4);
});

test("William chooses more independent wanders; Marcus favours standing and following", () => {
  const counts = { william: { roam: 0, follow: 0, stand: 0 }, marcus: { roam: 0, follow: 0, stand: 0 } };
  for (let seed = 1; seed <= 1000; seed++) {
    const world = fixture(randomSeed(seed));
    Object.values(world.actors).forEach((actor) => {
      actor.decisionIn = 0;
      actor.encounterCooldown = 100;
    });
    world.step(.01);
    for (const actor of Object.values(world.actors)) {
      if (actor.state === "walking") counts[actor.name][actor.walkPurpose === "roam" ? "roam" : "follow"]++;
      if (actor.state === "idle") counts[actor.name].stand++;
    }
  }
  assert.ok(counts.william.roam > counts.marcus.roam * 2);
  assert.ok(counts.marcus.follow > counts.marcus.roam * 2);
  assert.ok(counts.marcus.stand > counts.william.stand);
});

test("joining at either edge keeps both seats inside the right half", () => {
  for (const edge of ["left", "right"]) {
    const world = fixture();
    const { william, marcus } = world.actors;
    sleeping(william);
    william.x = edge === "left" ? world.minX : world.maxX;
    Object.assign(marcus, {
      state: "walking", x: william.x + (edge === "left" ? 80 : -80),
      targetX: william.x, tiredness: 0,
    });
    world.step(7);
    assert.equal(marcus.state, "sitting");
    assert.ok(world.restingTogether());
    assert.ok(marcus.x >= world.minX && marcus.x <= world.maxX);
    assert.ok(william.x >= world.minX && william.x <= world.maxX);
  }
});

test("seeded ten-minute lives cover the behaviours without locks or offscreen actors", () => {
  const seen = new Set();
  const stories = [];
  for (let seed = 1; seed <= 20; seed++) {
    const world = new ChibiWorld(1440, 64, randomSeed(seed));
    const story = [];
    let previous = "";
    for (let step = 0; step < 6000; step++) {
      world.step(.1);
      if (step > 0 && step % 700 === 0) world.resize(step % 1400 === 0 ? 920 : 1440, 64);
      const signature = Object.values(world.actors).map((a) => `${a.state}:${a.soloAction}:${a.walkPurpose}`).join("/") + world.event?.kind;
      if (signature !== previous) { story.push(signature); previous = signature; }
      for (const actor of Object.values(world.actors)) {
        seen.add(`${actor.name}:${actor.state}`);
        if (actor.state === "solo") seen.add(`${actor.name}:${actor.soloAction}`);
        if (actor.state === "walking") seen.add(actor.walkPurpose);
        assert.ok(actor.x >= world.minX && actor.x <= world.maxX);
        assert.ok(Number.isFinite(actor.tiredness) && actor.tiredness >= 0);
        assert.ok(actor.stateTime < 130, `stuck in ${actor.state}`);
      }
      if (world.event) {
        seen.add(world.event.kind);
        assert.ok(Object.values(world.actors).every((actor) => actor.state === "couple"));
      }
    }
    stories.push(story.join("|"));
  }
  for (const action of ["kiss", "lean", "poke", "join", "roam", "findPartner", "william:look", "william:groom", "marcus:look", "marcus:stretch", "william:asleep", "marcus:asleep", "william:waking", "marcus:waking"]) {
    assert.ok(seen.has(action), `never observed ${action}`);
  }
  assert.equal(new Set(stories).size, 20);
});
