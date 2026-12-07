import { chooseSleepSide } from "./napGeometry";

export type Character = "william" | "marcus";
export type BehaviourState = "idle" | "walking" | "solo" | "couple" | "noticing" | "sitting" | "sleepy" | "dozing" | "asleep" | "waking" | "awake";
export type CoupleAction = "kiss" | "lean" | "poke";
type WalkPurpose = "roam" | "findPartner" | "join";

// Seconds and CSS pixels. These are the main knobs for watching/tuning V1.
export const behaviour = {
  decision: [3, 7],
  speed: [32, 44],
  sleepDuration: [30, 120],
  restAt: 15,
  fatigue: { roam: 1, solo: 2, couple: 3 },
  shortRestRecovery: 5,
  choices: {
    william: { idle: .25, roam: .42, solo: .18, partner: .15 },
    marcus: { idle: .48, roam: .1, solo: .12, partner: .3 },
  },
  encounterWidths: 1.7,
  coupleCooldown: [20, 36],
  joinChance: { william: .9, marcus: .8 },
  wakeStayChance: .85,
  awakeSeatDuration: [2, 3],
} as const;

export function sleepChance(tiredness: number, besideSleepingPartner = false) {
  if (besideSleepingPartner) return Math.min(.9, .25 + tiredness * .03);
  if (tiredness < behaviour.restAt) return 0;
  return Math.min(.85, .6 + (tiredness - behaviour.restAt) * .025);
}

export type Companion = {
  name: Character;
  state: BehaviourState;
  stateTime: number;
  x: number;
  targetX: number;
  walkPurpose: WalkPurpose;
  speed: number;
  walkDistance: number;
  tiredness: number;
  decisionIn: number;
  cooldown: number;
  encounterCooldown: number;
  sleepCooldown: number;
  blinkIn: number;
  blinkFor: number;
  soloAction: "look" | "groom" | "stretch";
  lastSolo: string;
  soloDuration: number;
  noticingSleep: boolean;
  sleepDuration: number;
  sleepFatigue: number;
  waitForPartner: boolean;
};

export type CoupleEvent = {
  kind: CoupleAction;
  time: number;
  duration: number;
  from: Record<Character, number>;
  to: Record<Character, number>;
};

export function isSeated(actor: Companion) {
  return ["sitting", "sleepy", "dozing", "asleep", "waking", "awake"].includes(actor.state);
}

const canMeet = (actor: Companion) => actor.state === "idle" || (actor.state === "walking" && actor.walkPurpose !== "join");
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

/** A DOM-free clock: no script timeline, per-actor timers, or background catch-up. */
export class ChibiWorld {
  readonly actors: Record<Character, Companion>;
  event: CoupleEvent | null = null;
  lastCouple: CoupleAction | null = null;
  width: number;
  spriteWidth: number;
  private random: () => number;
  private wakeStayChance: number;

  constructor(width: number, spriteWidth: number, random = Math.random, options: { wakeStayChance?: number } = {}) {
    this.width = width;
    this.spriteWidth = spriteWidth;
    this.random = random;
    this.wakeStayChance = options.wakeStayChance ?? behaviour.wakeStayChance;
    const make = (name: Character, x: number): Companion => ({
      name, x: this.bound(x), targetX: this.bound(x), state: "idle", stateTime: 0,
      walkPurpose: "roam", speed: this.between(behaviour.speed), walkDistance: 0,
      tiredness: 0, decisionIn: this.between([2, 6]), cooldown: 5,
      encounterCooldown: 0, sleepCooldown: 0, blinkIn: this.between([2, 5]), blinkFor: 0,
      soloAction: "look", lastSolo: "", soloDuration: 5, noticingSleep: false,
      sleepDuration: 40, sleepFatigue: 0, waitForPartner: false,
    });
    this.actors = {
      william: make("william", width - 20 - spriteWidth),
      marcus: make("marcus", width - 20 - spriteWidth * 2.2),
    };
  }

  private between(range: readonly [number, number]) {
    return range[0] + this.random() * (range[1] - range[0]);
  }

  get minX() {
    return Math.max(20, this.width / 2);
  }

  get maxX() {
    return Math.max(this.minX, this.width - 20 - this.spriteWidth);
  }

  private bound(x: number) {
    return clamp(x, this.minX, this.maxX);
  }

  private seat(sleeper: Companion, visitor: Companion) {
    return chooseSleepSide(sleeper.x, visitor.x, this.spriteWidth, this.width, this.minX);
  }

  partner(actor: Companion) {
    return this.actors[actor.name === "william" ? "marcus" : "william"];
  }

  distance() {
    return Math.abs(this.actors.william.x - this.actors.marcus.x);
  }

  restingTogether() {
    return Object.values(this.actors).every(isSeated) && this.distance() < this.spriteWidth * .85;
  }

  private enter(actor: Companion, state: BehaviourState) {
    actor.state = state;
    actor.stateTime = 0;
  }

  private idle(actor: Companion) {
    if (actor.tiredness >= behaviour.restAt) {
      this.sit(actor);
      return;
    }
    this.enter(actor, "idle");
    actor.decisionIn = this.between(behaviour.decision);
  }

  private walk(actor: Companion, targetX: number, purpose: WalkPurpose = "roam") {
    actor.targetX = this.bound(targetX);
    actor.walkDistance = 0;
    actor.walkPurpose = purpose;
    actor.speed = this.between(behaviour.speed);
    this.enter(actor, "walking");
  }

  private roam(actor: Companion) {
    // Explore the right half only; distance scales with the current viewport.
    const available = this.maxX - this.minX;
    const span = this.between([available * .18, available * .9]);
    const direction = this.random() < .5 ? -1 : 1;
    let target = this.bound(actor.x + span * direction);
    if (Math.abs(target - actor.x) < 30) target = this.bound(actor.x - span * direction);
    this.walk(actor, target);
  }

  private solo(actor: Companion) {
    const special = actor.name === "william" ? "groom" : "stretch";
    // A mild repetition penalty still permits either choice.
    actor.soloAction = this.random() < (actor.lastSolo === "look" ? .3 : .65) ? "look" : special;
    actor.lastSolo = actor.soloAction;
    actor.soloDuration = actor.soloAction === "look" ? (actor.name === "marcus" ? 6.5 : 4.5) : 3.6;
    this.enter(actor, "solo");
  }

  private sit(actor: Companion) {
    this.enter(actor, "sitting");
    // Joining while fresh means sitting awake longer than joining exhausted.
    const joining = this.partner(actor).state === "asleep";
    actor.decisionIn = joining
      ? actor.tiredness >= behaviour.restAt ? this.between([1.5, 3]) : this.between([6, 12])
      : this.between([3, 7]);
  }

  private chargeWalk(actor: Companion) {
    // Completed or interrupted trips cost once, regardless of their length.
    if (actor.walkDistance > .5) actor.tiredness += behaviour.fatigue.roam;
    actor.walkDistance = 0;
  }

  private notice(actor: Companion, join: boolean) {
    if (actor.state === "walking") this.chargeWalk(actor);
    this.enter(actor, "noticing");
    actor.noticingSleep = join;
    actor.decisionIn = this.between([1.8, 3.2]);
  }

  private finishWalk(actor: Companion) {
    this.chargeWalk(actor);
    if (actor.walkPurpose === "join" && this.partner(actor).state === "asleep") {
      this.sit(actor);
    } else {
      this.idle(actor);
    }
  }

  private encounter(actor: Companion) {
    const partner = this.partner(actor);
    if (actor.encounterCooldown > 0 || this.distance() > this.spriteWidth * behaviour.encounterWidths) return false;
    if (partner.state === "asleep") {
      actor.encounterCooldown = this.between([22, 35]);
      const roll = this.random();
      if (roll < behaviour.joinChance[actor.name]) {
        this.notice(actor, true);
        return true;
      }
      // Of the remaining encounters, most stop and look; a few simply pass.
      if (roll < (actor.name === "marcus" ? .95 : .98)) {
        this.notice(actor, false);
        return true;
      }
      return false;
    }
    if (!canMeet(partner) || actor.cooldown > 0 || partner.cooldown > 0) return false;
    actor.encounterCooldown = this.between([12, 22]);
    partner.encounterCooldown = actor.encounterCooldown;
    if (this.random() < .55) return this.startCouple();
    // Passing is a real outcome, rather than every crossing forcing affection.
    return false;
  }

  private decide(actor: Companion) {
    const partner = this.partner(actor);
    if (actor.tiredness >= behaviour.restAt) {
      this.sit(actor);
      return;
    }
    if (this.encounter(actor)) return;
    const roll = this.random();
    const weights = behaviour.choices[actor.name];
    if (roll < weights.idle) this.idle(actor);
    else if (roll < weights.idle + weights.roam) this.roam(actor);
    else if (roll < weights.idle + weights.roam + weights.solo) this.solo(actor);
    else {
      if (this.distance() <= this.spriteWidth * behaviour.encounterWidths) {
        if (actor.cooldown <= 0 && partner.cooldown <= 0 && canMeet(partner)) this.startCouple();
        else this.idle(actor);
      } else {
        // Walk toward him first. No couple event is reserved at a distance.
        const side = actor.x < partner.x ? -1 : 1;
        this.walk(actor, partner.x + side * this.spriteWidth * 1.15, "findPartner");
      }
    }
  }

  /** Returns false for distant, sleeping, or busy actors, even if requested. */
  startCouple(kind?: CoupleAction) {
    const { william, marcus } = this.actors;
    if (this.event || !canMeet(william) || !canMeet(marcus)
      || this.distance() > this.spriteWidth * behaviour.encounterWidths
      || william.cooldown > 0 || marcus.cooldown > 0) return false;
    const choices: CoupleAction[] = ["kiss", "lean", "poke"];
    const options = choices.filter((choice) => choice !== this.lastCouple);
    const selected = kind ?? options[Math.floor(this.random() * options.length)];
    // Finishing a walk at the threshold means taking a seat before another act.
    const walkers = Object.values(this.actors).filter((actor) => actor.state === "walking");
    const tired = Object.values(this.actors).filter((actor) => actor.tiredness
      + (actor.state === "walking" && actor.walkDistance > .5 ? behaviour.fatigue.roam : 0) >= behaviour.restAt);
    if (tired.length) {
      tired.forEach((actor) => {
        if (actor.state === "walking") this.chargeWalk(actor);
        this.sit(actor);
      });
      return false;
    }
    walkers.forEach((actor) => this.chargeWalk(actor));
    const target = this.seat(marcus, william);
    this.event = {
      kind: selected, time: 0,
      duration: selected === "lean" ? this.between([10, 15]) : selected === "kiss" ? 8 : 7.5,
      from: { william: william.x, marcus: marcus.x },
      to: { william: target.visitorX, marcus: marcus.x },
    };
    this.lastCouple = selected;
    Object.values(this.actors).forEach((actor) => {
      this.enter(actor, "couple");
    });
    return true;
  }

  private stepActor(actor: Companion, dt: number) {
    const partner = this.partner(actor);
    actor.stateTime += dt;
    actor.cooldown = Math.max(0, actor.cooldown - dt);
    actor.encounterCooldown = Math.max(0, actor.encounterCooldown - dt);
    actor.sleepCooldown = Math.max(0, actor.sleepCooldown - dt);
    actor.blinkFor = Math.max(0, actor.blinkFor - dt);
    actor.blinkIn -= dt;
    if (actor.blinkIn <= 0) {
      actor.blinkFor = .11;
      actor.blinkIn = this.between([2.5, 6]);
    }
    if (actor.state === "asleep") {
      actor.tiredness = Math.max(0, actor.tiredness - dt * actor.sleepFatigue / actor.sleepDuration);
    }
    switch (actor.state) {
      case "idle":
        actor.decisionIn -= dt;
        if (actor.decisionIn <= 0) this.decide(actor);
        break;
      case "walking": {
        if (actor.walkPurpose === "join" && partner.state !== "asleep") {
          this.chargeWalk(actor);
          this.idle(actor);
          break;
        }
        if (actor.walkPurpose === "findPartner") {
          const side = actor.x < partner.x ? -1 : 1;
          actor.targetX = this.bound(partner.x + side * this.spriteWidth * 1.15);
          if (this.distance() <= this.spriteWidth * 1.2) {
            this.finishWalk(actor);
            break;
          }
        }
        const distance = actor.targetX - actor.x;
        const amount = Math.min(Math.abs(distance), actor.speed * dt);
        actor.x = this.bound(actor.x + Math.sign(distance) * amount);
        actor.walkDistance += amount;
        if (actor.walkPurpose !== "join" && this.encounter(actor)) break;
        if (actor.state !== "walking") break;
        if (Math.abs(actor.x - actor.targetX) < .1) this.finishWalk(actor);
        break;
      }
      case "solo":
        if (actor.stateTime >= actor.soloDuration) {
          actor.tiredness += behaviour.fatigue.solo;
          this.idle(actor);
        }
        break;
      case "noticing":
        actor.decisionIn -= dt;
        if (actor.decisionIn <= 0) {
          if (actor.noticingSleep && partner.state === "asleep") {
            const target = this.seat(partner, actor);
            this.walk(actor, target.visitorX, "join");
          } else this.roam(actor);
        }
        break;
      case "sitting": {
        actor.decisionIn -= dt;
        if (actor.decisionIn > 0) break;
        const together = this.restingTogether() && partner.state === "asleep";
        if (actor.sleepCooldown <= 0 && this.random() < sleepChance(actor.tiredness, together)) this.enter(actor, "sleepy");
        else this.stand(actor);
        break;
      }
      case "sleepy":
        if (actor.stateTime >= 8) this.enter(actor, "dozing");
        break;
      case "dozing":
        if (actor.stateTime >= 2.4) {
          this.enter(actor, "asleep");
          actor.sleepDuration = this.between(behaviour.sleepDuration);
          actor.sleepFatigue = actor.tiredness;
          actor.waitForPartner = false;
        }
        break;
      case "asleep":
        if (actor.stateTime >= actor.sleepDuration) {
          this.enter(actor, "waking");
          actor.tiredness = 0;
          actor.sleepCooldown = this.between([30, 45]);
        }
        break;
      case "waking":
        if (actor.stateTime >= (actor.name === "marcus" ? 2.6 : 1.6)) {
          this.enter(actor, "awake");
          // Roll once per waking, rather than rerolling until he leaves.
          actor.waitForPartner = this.restingTogether() && partner.state === "asleep"
            && this.random() < this.wakeStayChance;
          actor.decisionIn = this.between(behaviour.awakeSeatDuration);
        }
        break;
      case "awake":
        if (actor.waitForPartner) {
          if (this.restingTogether() && partner.state === "asleep") break;
          actor.waitForPartner = false;
          // Take a moment to straighten up after his partner wakes or leaves.
          actor.decisionIn = this.between(behaviour.awakeSeatDuration);
        }
        actor.decisionIn -= dt;
        if (actor.decisionIn <= 0) this.stand(actor);
        break;
      case "couple":
        break;
    }
  }

  private stand(actor: Companion) {
    // A short sit takes the edge off even when the sleep roll says "get up".
    // This prevents an immediate sit/stand loop at the same 15-point threshold.
    actor.tiredness = Math.max(0, actor.tiredness - behaviour.shortRestRecovery);
    this.idle(actor);
    actor.cooldown = 10;
    actor.encounterCooldown = 18;
    // Step away from his partner before returning to the ordinary lottery.
    const partner = this.partner(actor);
    if (this.distance() < this.spriteWidth) {
      const away = actor.x < partner.x ? -1 : 1;
      const target = this.bound(actor.x + away * this.between([80, 160]));
      if (Math.abs(target - actor.x) > 15) this.walk(actor, target);
    }
  }

  step(dt: number) {
    if (dt <= 0 || !Number.isFinite(dt)) return;
    // Substeps make encounters reliable even when a frame is delayed.
    const steps = Math.ceil(dt / .1);
    const delta = dt / steps;
    for (let i = 0; i < steps; i++) {
      if (this.event) {
        const event = this.event;
        event.time += delta;
        const progress = Math.min(1, event.time / 1.2);
        const ease = progress * progress * (3 - 2 * progress);
        Object.values(this.actors).forEach((actor) => {
          actor.x = event.from[actor.name] + (event.to[actor.name] - event.from[actor.name]) * ease;
        });
        if (event.time >= event.duration) {
          this.event = null;
          Object.values(this.actors).forEach((actor) => {
            actor.tiredness += behaviour.fatigue.couple;
            actor.cooldown = this.between(behaviour.coupleCooldown);
            this.idle(actor);
          });
        }
      }
      Object.values(this.actors).forEach((actor) => this.stepActor(actor, delta));
    }
  }

  resize(width: number, spriteWidth: number) {
    const sharedSeat = this.restingTogether();
    const oldMin = this.minX;
    const oldSpan = Math.max(1, this.maxX - oldMin);
    this.width = width;
    this.spriteWidth = spriteWidth;
    const span = Math.max(1, this.maxX - this.minX);
    const remap = (x: number) => this.minX + (x - oldMin) / oldSpan * span;
    Object.values(this.actors).forEach((actor) => {
      actor.x = this.bound(remap(actor.x));
      actor.targetX = this.bound(remap(actor.targetX));
    });
    const { william, marcus } = this.actors;
    if (this.event) {
      const target = this.seat(marcus, william);
      this.event.from = { william: remap(this.event.from.william), marcus: remap(this.event.from.marcus) };
      this.event.to = { william: target.visitorX, marcus: marcus.x };
    } else if (sharedSeat) {
      william.x = this.seat(marcus, william).visitorX;
    }
    Object.values(this.actors).forEach((actor) => {
      if (actor.state === "walking" && actor.walkPurpose === "join") {
        actor.targetX = this.seat(this.partner(actor), actor).visitorX;
      }
    });
  }
}
