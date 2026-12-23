import { CarState } from "./CarState";

/** What a step of scoring brought: a chain banked or lost, the turbo, a linked drift. */
export type ScoreEvent = "banked" | "lost" | "turbo" | "link" | null;

/**
 * The drift points. While the car slides it earns points; drifts close to
 * each other raise the multiplier; once it has gone straight for a moment the
 * chain is banked, and a wall or a spin before that loses it. The points also fill the
 * turbo, which fires as the drift ends.
 */
export class DriftScore {
    /** Points a second: degrees × m/s × this. */
    static readonly RATE = 0.1;
    /** A new drift within this many seconds of the last links to it and raises the multiplier. */
    static readonly LINK_TIME = 1.5;
    static readonly MOST_MULTIPLIER = 5;
    /** A wall hit faster than this (m/s) loses the chain. */
    static readonly LOSING_HIT = 3;
    /** The points that fill the turbo, and how long it lasts (s). */
    static readonly TURBO_POINTS = 900;
    static readonly TURBO_TIME = 1.5;

    /** Points banked. */
    total = 0;
    /** The chain's points not yet banked, and its multiplier. */
    chain = 0;
    multiplier = 1;
    /** Sliding now, and the seconds since the last slide ended. */
    sliding = false;
    since = Infinity;
    /** The turbo's charge, 0 to 1. */
    charge = 0;
    /** The biggest chain banked (points with their multiplier). */
    best = 0;

    /** The chain as it would bank now. */
    get pending(): number {
        return Math.round(this.chain * this.multiplier);
    }

    /** Moves the score on by `dt`. `wallHit` is the speed the car hit a wall with (0 if none). Starts the car's turbo when it fires. */
    update(car: CarState, wallHit: number, dt: number): ScoreEvent {
        const was = this.sliding;
        this.sliding = car.isDrifting;
        if (wallHit > DriftScore.LOSING_HIT && (this.sliding || this.chain > 0)) return this.lose();
        // A spin is a drift lost: it earns nothing and takes the chain.
        if (car.isSpinning) {
            this.sliding = false;
            return this.chain > 0 ? this.lose() : null;
        }
        if (this.sliding) return this.slide(car, was, dt);
        // The drift just ended: the turbo, if it is full.
        if (was && this.charge >= 1) {
            this.charge = 0;
            car.boost = DriftScore.TURBO_TIME;
            return "turbo";
        }
        this.since += dt;
        if (this.chain > 0 && this.since >= DriftScore.LINK_TIME) return this.bank();
        return null;
    }

    private slide(car: CarState, was: boolean, dt: number): ScoreEvent {
        let event: ScoreEvent = null;
        if (!was && this.chain > 0 && this.since < DriftScore.LINK_TIME) {
            this.multiplier = Math.min(DriftScore.MOST_MULTIPLIER, this.multiplier + 1);
            event = "link";
        }
        const degrees = Math.min(60, (Math.abs(car.driftAngle) * 180) / Math.PI);
        const points = degrees * car.speed * DriftScore.RATE * dt;
        this.chain += points;
        this.charge = Math.min(1, this.charge + (points * this.multiplier) / DriftScore.TURBO_POINTS);
        this.since = 0;
        return event;
    }

    private bank(): ScoreEvent {
        const banked = this.pending;
        this.total += banked;
        this.best = Math.max(this.best, banked);
        this.chain = 0;
        this.multiplier = 1;
        return "banked";
    }

    private lose(): ScoreEvent {
        this.chain = 0;
        this.multiplier = 1;
        this.since = Infinity;
        return "lost";
    }
}
