import { Playfield, simulate } from "./ballFlight";
import { ClubId, clubOf, lieFactor, MAX_PUTT, REACH, shotFor } from "./clubs";
import { HoleMap } from "./HoleMap";
import { directionTo, distance, Spot } from "./surfaces";
import { Swing } from "./swing";

export type CpuSkill = "easy" | "medium" | "hard";

/** The spread of each error: power (a share), aim (radians), curve; and the same for putts. */
export const CPU_ERROR: Record<CpuSkill, { power: number; aim: number; curve: number; putt: number; puttAim: number }> = {
    easy: { power: 0.085, aim: 0.032, curve: 0.3, putt: 0.15, puttAim: 0.028 },
    medium: { power: 0.065, aim: 0.024, curve: 0.2, putt: 0.11, puttAim: 0.018 },
    hard: { power: 0.03, aim: 0.008, curve: 0.07, putt: 0.05, puttAim: 0.007 },
};

export interface CpuPlan {
    club: ClubId;
    aim: number;
    swing: Swing;
}

/** Metres added to a shot that ends badly. */
const PENALTY: Record<string, number> = { water: 1e4, out: 1e4, sand: 25, rough: 8, green: -5 };

/** An answer that takes a while: it stops now and then, for the frame to go on. */
type Thinking<T> = Generator<void, T, void>;

/** Plans a shot in one go. */
export function planShot(skill: CpuSkill, hole: HoleMap, from: Spot, random: () => number): CpuPlan {
    const thinking = thinkShot(skill, hole, from, random);
    for (;;) {
        const step = thinking.next();
        if (step.done) return step.value;
    }
}

/**
 * The computer plays like a careful golfer: it tries shots in its head, takes
 * the one that ends best, and swings with errors that depend on its skill.
 * That is a lot of flights, so it stops after each few: ask for some every frame.
 */
export function* thinkShot(skill: CpuSkill, hole: HoleMap, from: Spot, random: () => number): Thinking<CpuPlan> {
    const error = CPU_ERROR[skill];
    // Beginners forget the wind.
    const field = skill === "easy" ? { ...hole.field, wind: undefined } : hole.field;
    const putting = field.ground.surface(from.x, from.z) === "green" && distance(from, field.cup) <= MAX_PUTT * 1.2;
    const best = putting ? yield* bestPutt(field, from) : yield* bestShot(field, hole.fairway, from);
    const swing: Swing = putting
        ? { power: clamp(best.power * (1 + gauss(random) * error.putt), 0.02, 1), curve: 0 }
        : { power: clamp(best.power * (1 + gauss(random) * error.power), 0.05, 1), curve: clamp(gauss(random) * error.curve, -1, 1) };
    return { club: best.club, aim: best.aim + gauss(random) * (putting ? error.puttAim : error.aim), swing };
}

interface Idea {
    club: ClubId;
    power: number;
    aim: number;
    score: number;
}

/** The putt that drops, or ends nearest. */
function* bestPutt(field: Playfield, from: Spot): Thinking<Idea> {
    const length = distance(from, field.cup) / MAX_PUTT, line = directionTo(from, field.cup);
    let best: Idea = { club: "putter", power: Math.min(1, length), aim: line, score: Infinity };
    for (let turn = -0.12; turn <= 0.121; turn += 0.01) {
        for (let power = Math.max(0.02, length * 0.6); power <= Math.min(1, length * 1.8 + 0.05); power += 0.01) {
            yield;
            const { phase, end } = simulate(field, from, shotFor(clubOf("putter"), power, line + turn), 20);
            const score = phase === "holed" ? Math.abs(turn) - 1 : Math.hypot(end[0] - field.cup.x, end[2] - field.cup.z);
            if (score < best.score) best = { club: "putter", power, aim: line + turn, score };
        }
    }
    return best;
}

/** The club, power and aim that end nearest the flag, clear of trouble. On long holes it also tries for the fairway. */
function* bestShot(field: Playfield, fairway: Spot[], from: Spot): Thinking<Idea> {
    const { ground, cup } = field;
    const lie = ground.surface(from.x, from.z), left = distance(from, cup);
    const targets = [cup, ...fairway.filter((spot) => distance(spot, from) > 40 && distance(spot, cup) < left)];
    const clubs: ClubId[] = lie === "tee" ? ["driver", "wood", "iron", "wedge"] : ["wood", "iron", "wedge"];
    let best: Idea = { club: "wedge", power: 0.5, aim: directionTo(from, cup), score: Infinity };
    for (const target of targets) {
        const length = distance(from, target), line = directionTo(from, target);
        for (const club of clubs) {
            const keep = lieFactor(lie, club);
            const tooShort = REACH[club] * keep < length * 0.55 && club !== "driver" && club !== "wood";
            if (tooShort || (REACH[club] > length * 2.2 && club !== "wedge")) continue;
            for (let power = 0.3; power <= 1.001; power += 0.07) {
                yield;
                for (let turn = -0.06; turn <= 0.061; turn += 0.015) {
                    const shot = shotFor(clubOf(club), power, line + turn);
                    shot.speed *= keep;
                    const { end, phase } = simulate(field, from, shot);
                    const score = Math.hypot(end[0] - cup.x, end[2] - cup.z) + (PENALTY[phase] ?? PENALTY[ground.surface(end[0], end[2])] ?? 0);
                    if (score < best.score) best = { club, power, aim: line + turn, score };
                }
            }
        }
    }
    return best;
}

function clamp(value: number, min: number, max: number): number {
    return Math.max(min, Math.min(max, value));
}

/** A random number around 0, rarely far from it. */
function gauss(random: () => number): number {
    return Math.sqrt(-2 * Math.log(Math.max(1e-9, random()))) * Math.cos(2 * Math.PI * random());
}
