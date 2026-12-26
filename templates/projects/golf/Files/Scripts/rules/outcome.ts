import type { BallPhase } from "./ballFlight";
import { MAX_STROKES } from "./match";
import { MISS_METRES } from "./modes";
import { scoreName } from "./score";
import type { Surface } from "./surfaces";

/** A shot that has ended. */
export interface EndedShot {
    phase: BallPhase;
    lie: Surface;
    /** Metres it went, and metres left to the flag. */
    length: number;
    left: number;
}

/** What a shot means: the words, the score, and what happens next. */
export interface Outcome {
    title: string;
    note: string;
    /** From 0 (nothing special) to 4 (a hole in one). */
    joy: number;
    /** Strokes or the one-shot score so far. */
    score: number;
    /** The turn of this player is over. */
    done: boolean;
    /** Where the next shot is from: where the ball is, dry land, or the same place again. */
    next: "here" | "drop" | "again";
}

const LIES: Record<Surface, string> = {
    tee: "Tee", fairway: "Fairway", rough: "Rough", sand: "Sand", green: "Green", water: "Water", out: "Out",
};

export function metres(value: number): string {
    return `${value < 9.95 ? value.toFixed(1) : Math.round(value)} m`;
}

export function lieName(lie: Surface): string {
    return LIES[lie];
}

/** A shot of a round, the `strokes`th on a hole. */
export function judgeStroke(shot: EndedShot, strokes: number, par: number): Outcome {
    if (shot.phase === "holed") {
        const joy = strokes === 1 ? 4 : Math.max(0, par - strokes + 1);
        return { title: scoreName(strokes, par), note: strokes === 1 ? "1 stroke" : `${strokes} strokes`, joy: strokes < par ? joy : 0, score: strokes, done: true, next: "here" };
    }
    const lost = shot.phase === "water" || shot.phase === "out";
    const score = strokes + Number(lost);
    if (score >= MAX_STROKES) return { title: "Pick it up", note: `${MAX_STROKES} strokes on this hole`, joy: 0, score: MAX_STROKES, done: true, next: "here" };
    const go = { joy: 0, score, done: false };
    if (shot.phase === "water") return { ...go, title: "Water!", note: "+1 stroke · dropped on the bank", next: "drop" };
    if (shot.phase === "out") return { ...go, title: "Out of bounds!", note: "+1 stroke · again from the same place", next: "again" };
    return { ...go, title: LIES[shot.lie], note: `${metres(shot.length)} · ${metres(shot.left)} to go`, next: "here" };
}

/** The one shot of a nearest-the-flag challenge. */
export function judgeNearest(shot: EndedShot): Outcome {
    const end = { done: true, next: "here" } as const;
    if (shot.phase === "holed") return { ...end, title: "In the cup!", note: "0 m", joy: 4, score: 0 };
    if (shot.phase === "water" || shot.phase === "out") {
        return { ...end, title: shot.phase === "water" ? "Water!" : "Out of bounds!", note: `counts as ${MISS_METRES} m`, joy: 0, score: MISS_METRES };
    }
    const score = Math.round(shot.left * 10) / 10;
    return { ...end, title: `${score.toFixed(1)} m`, note: "from the flag", joy: score < 3 ? 2 : 0, score };
}

/** A ball at the range, with the points of the ring it stopped in. */
export function judgeRange(shot: EndedShot, points: number): Outcome {
    const joy = { 50: 3, 25: 2 }[points] ?? 0;
    return { title: points ? `${points} points` : "Missed", note: metres(shot.length), joy, score: points, done: true, next: "here" };
}
