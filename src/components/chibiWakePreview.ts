import type { Character, ChibiWorld } from "./chibiBehaviour";

/** A short, repeatable setup for the local preview; normal life never calls it. */
export function setupWakePreview(world: ChibiWorld, firstAwake: Character, marcusSide: "left" | "right" = "left") {
  const gap = world.spriteWidth * .58;
  const leftX = Math.min(world.maxX - gap, world.minX + (world.maxX - world.minX) * .35);
  for (const actor of Object.values(world.actors)) {
    const onRight = marcusSide === "right" ? actor.name === "marcus" : actor.name === "william";
    const x = leftX + (onRight ? gap : 0);
    Object.assign(actor, {
      state: "asleep", stateTime: 0, x, targetX: x,
      tiredness: 8, sleepFatigue: 8,
      sleepDuration: actor.name === firstAwake ? 3 : 17,
      waitForPartner: false,
    });
  }
}

/** Exercise the real kiss event and renderer without altering its choreography. */
export function setupKissPreview(world: ChibiWorld, marcusSide: "left" | "right") {
  setupWakePreview(world, "william", marcusSide);
  for (const actor of Object.values(world.actors)) {
    Object.assign(actor, { state: "idle", stateTime: 0, tiredness: 0, cooldown: 0, decisionIn: 1000 });
  }
  world.startCouple("kiss");
}
