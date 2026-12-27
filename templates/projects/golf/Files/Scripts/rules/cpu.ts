import { Playfield, simulate } from "./ballFlight";
import { ClubId, clubOf, lieFactor, MAX_PUTT, REACH, shotFor } from "./clubs";
import { HoleMap } from "./HoleMap";
import { directionTo, distance, Spot, Surface } from "./surfaces";
import { Swing } from "./swing";

export type CpuSkill = "easy" | "medium" | "hard";

/** The spread of each error: power (a share), aim (radians), curve; and the same for putts. */
export const CPU_ERROR: Record<CpuSkill, { power: number; aim: number; curve: number; putt: number; puttAim: number }> = {
    easy: { power: 0.085, aim: 0.032, curve: 0.3, putt: 0.15, puttAim: 0.028 },
    medium: { power: 0.065, aim: 0.024, curve: 0.2, putt: 0.11, puttAim: 0.018 },
    hard: { power: 0.03, aim: 0.008, curve: 0.07, putt: 0.05, puttAim: 0.007 },
};

/** Metres added to a shot that ends in a bad place. */
const PENALTY: Partial<Record<Surface, number>> = { water: 1e4, out: 1e4, sand: 25, rough: 8, green: -5 };

/** What the computer decided to play. */
export interface CpuPlan {
    club: ClubId;
    aim: number;
    swing: Swing;
}

/** A shot the computer tried in its head. */
interface Idea {
    club: ClubId;
    power: number;
    aim: number;
    /** The lower, the better: about how many metres from the cup it ends. */
    score: number;
}

/**
 * An answer that takes many frames to work out. Each `yield` is a place to
 * stop until the next frame, so that the game does not freeze meanwhile.
 */
type Thinking<T> = Generator<void, T, void>;

/**
 * The computer plays like a careful golfer: it tries many shots in its head,
 * takes the one that ends best, and then swings with small errors that depend
 * on its skill.
 */
export function* thinkShot(skill: CpuSkill, hole: HoleMap, from: Spot, random: () => number): Thinking<CpuPlan> {
    const field = skill === "easy" ? withoutWind(hole.field) : hole.field;
    if (isPutt(field, from)) {
        const putt = yield* bestPutt(field, from);
        return puttWithErrors(putt, skill, random);
    }
    const shot = yield* bestShot(field, hole.fairway, from);
    return shotWithErrors(shot, skill, random);
}

/** Beginners forget the wind. */
function withoutWind(field: Playfield): Playfield {
    return { ...field, wind: undefined };
}

function isPutt(field: Playfield, from: Spot): boolean {
    return field.ground.surface(from.x, from.z) === "green" && distance(from, field.cup) <= MAX_PUTT * 1.2;
}

// --- Putts ---

/** Tries putts a little to each side and from soft to hard. Takes the one that drops, or ends nearest. */
function* bestPutt(field: Playfield, from: Spot): Thinking<Idea> {
    const straight = directionTo(from, field.cup);
    // The power that would just get there on a flat green.
    const flatPower = distance(from, field.cup) / MAX_PUTT;
    const softest = Math.max(0.02, flatPower * 0.6);
    const hardest = Math.min(1, flatPower * 1.8 + 0.05);

    let best: Idea = { club: "putter", power: Math.min(1, flatPower), aim: straight, score: Infinity };
    for (let turn = -0.12; turn <= 0.121; turn += 0.01) {
        for (let power = softest; power <= hardest; power += 0.01) {
            yield;
            const score = scorePutt(field, from, power, straight, turn);
            if (score < best.score) best = { club: "putter", power, aim: straight + turn, score };
        }
    }
    return best;
}

/** Metres from the cup. Putts that drop come first, the straightest before the others. */
function scorePutt(field: Playfield, from: Spot, power: number, straight: number, turn: number): number {
    const putt = shotFor(clubOf("putter"), power, straight + turn);
    const { phase, end } = simulate(field, from, putt, 20);
    if (phase === "holed") return Math.abs(turn) - 1;
    return metresToCup(field, end);
}

// --- Longer shots ---

/** Tries every club that makes sense towards the flag, and towards the fairway on the way to it. */
function* bestShot(field: Playfield, fairway: Spot[], from: Spot): Thinking<Idea> {
    const lie = field.ground.surface(from.x, from.z);
    let best: Idea = { club: "wedge", power: 0.5, aim: directionTo(from, field.cup), score: Infinity };
    for (const target of targetsAhead(field.cup, fairway, from)) {
        for (const club of clubsFor(lie, distance(from, target))) {
            const idea = yield* bestWithClub(field, from, lie, club, directionTo(from, target));
            if (idea.score < best.score) best = idea;
        }
    }
    return best;
}

/** The cup, and the points of the fairway that are nearer to it but not too near to the ball. */
function targetsAhead(cup: Spot, fairway: Spot[], from: Spot): Spot[] {
    const toCup = distance(from, cup);
    return [cup, ...fairway.filter((point) => distance(point, from) > 40 && distance(point, cup) < toCup)];
}

/** The clubs worth trying from a lie, for a target so many metres away. */
function clubsFor(lie: Surface, length: number): ClubId[] {
    const clubs: ClubId[] = lie === "tee" ? ["driver", "wood", "iron", "wedge"] : ["wood", "iron", "wedge"];
    return clubs.filter((club) => {
        const isLong = club === "driver" || club === "wood";
        // The long clubs may fall short, and the wedge may go too far: there is nothing better.
        const tooShort = !isLong && REACH[club] * lieFactor(lie, club) < length * 0.55;
        const tooLong = club !== "wedge" && REACH[club] > length * 2.2;
        return !tooShort && !tooLong;
    });
}

/** Tries a club with several powers, and a little to each side. */
function* bestWithClub(field: Playfield, from: Spot, lie: Surface, club: ClubId, straight: number): Thinking<Idea> {
    let best: Idea = { club, power: 0, aim: straight, score: Infinity };
    for (let power = 0.3; power <= 1.001; power += 0.07) {
        yield;
        for (let turn = -0.06; turn <= 0.061; turn += 0.015) {
            const aim = straight + turn;
            const score = scoreShot(field, from, lie, club, power, aim);
            if (score < best.score) best = { club, power, aim, score };
        }
    }
    return best;
}

/** Metres from the cup, and more when it ends in a bad place. */
function scoreShot(field: Playfield, from: Spot, lie: Surface, club: ClubId, power: number, aim: number): number {
    const shot = shotFor(clubOf(club), power, aim);
    shot.speed *= lieFactor(lie, club);
    const { end, phase } = simulate(field, from, shot);
    const place = phase === "water" || phase === "out" ? phase : field.ground.surface(end[0], end[2]);
    return metresToCup(field, end) + (PENALTY[place] ?? 0);
}

function metresToCup({ cup }: Playfield, end: number[]): number {
    return Math.hypot(end[0] - cup.x, end[2] - cup.z);
}

// --- Errors ---

function puttWithErrors(putt: Idea, skill: CpuSkill, random: () => number): CpuPlan {
    const error = CPU_ERROR[skill];
    const power = clamp(putt.power * (1 + randomError(random) * error.putt), 0.02, 1);
    const aim = putt.aim + randomError(random) * error.puttAim;
    return { club: putt.club, aim, swing: { power, curve: 0 } };
}

function shotWithErrors(shot: Idea, skill: CpuSkill, random: () => number): CpuPlan {
    const error = CPU_ERROR[skill];
    const power = clamp(shot.power * (1 + randomError(random) * error.power), 0.05, 1);
    const curve = clamp(randomError(random) * error.curve, -1, 1);
    const aim = shot.aim + randomError(random) * error.aim;
    return { club: shot.club, aim, swing: { power, curve } };
}

/** A random number around 0, rarely far from it: a normal distribution (Box–Muller). */
function randomError(random: () => number): number {
    const size = Math.sqrt(-2 * Math.log(Math.max(1e-9, random())));
    return size * Math.cos(2 * Math.PI * random());
}

function clamp(value: number, min: number, max: number): number {
    return Math.max(min, Math.min(max, value));
}
