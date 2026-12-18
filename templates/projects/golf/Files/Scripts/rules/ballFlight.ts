import { FEEL, Ground, Spot } from "./surfaces";
import { Forest, hitTrees } from "./trees";

export const BALL = {
    radius: 0.02135,
    mass: 0.04593,
    /** Air density (kg/m³) and drag coefficient. */
    air: 1.2,
    drag: 0.25,
    /** Lift coefficient per unit of spin ratio (r·ω / v), and its cap. */
    liftPerSpin: 1.6,
    maxLift: 0.32,
    /** Spin halves in this many seconds in the air. */
    spinHalfLife: 7,
    gravity: 9.81,
    /** A bounce slower than this (m/s) becomes a roll. */
    rollBelow: 0.6,
    /** At rest below this speed (m/s), when the slope cannot keep it going. */
    restBelow: 0.04,
    /** The cup, and the fastest roll it catches: faster balls lip out. */
    cupRadius: 0.054,
    cupCatch: 1.5,
    step: 1 / 120,
};

/** A shot leaving the club. */
export interface Shot {
    /** m/s. */
    speed: number;
    /** Angle above the horizontal, radians. */
    launch: number;
    /** Radians from -z, positive to the right. */
    direction: number;
    /** rad/s; lifts the ball. */
    backspin: number;
    /** rad/s; positive curves to the right. */
    sidespin: number;
}

export type BallPhase = "flying" | "rolling" | "rest" | "holed" | "water" | "out";

export interface BallState {
    pos: number[];
    vel: number[];
    /** rad/s about the world's axes. */
    spin: number[];
    phase: BallPhase;
    /** Seconds since the shot. */
    time: number;
    /** Where it first touched the ground. */
    landed: number[] | null;
    /** Trunks hit, and steps spent in leaves. */
    trunkHits: number;
    inLeaves: number;
    /** It went over the edge of the cup already. */
    lipped: boolean;
}

/** Everything that acts on the ball. */
export interface Playfield {
    ground: Ground;
    cup: Spot;
    /** m/s. */
    wind?: Spot;
    trees?: Forest;
}

/** A playfield has a cup; this one is out of the way. */
export const NO_CUP: Spot = { x: 1e6, z: 1e6 };

export function restingBall(ground: Ground, { x, z }: Spot): BallState {
    return {
        pos: [x, ground.height(x, z) + BALL.radius, z], vel: [0, 0, 0], spin: [0, 0, 0],
        phase: "rest", time: 0, landed: null, trunkHits: 0, inLeaves: 0, lipped: false,
    };
}

export function isMoving(ball: BallState): boolean {
    return ball.phase === "flying" || ball.phase === "rolling";
}

/** Starts a shot from a ball at rest. */
export function hit(ball: BallState, shot: Shot): void {
    const along = Math.cos(shot.launch) * shot.speed;
    const fx = Math.sin(shot.direction), fz = -Math.cos(shot.direction);
    Object.assign(ball, {
        vel: [fx * along, Math.sin(shot.launch) * shot.speed, fz * along],
        spin: [-fz * shot.backspin, -shot.sidespin, fx * shot.backspin],
        phase: shot.launch < 0.02 ? "rolling" : "flying",
        time: 0, landed: null, trunkHits: 0, inLeaves: 0, lipped: false,
    });
}

/** Moves the ball by one step. */
export function stepBall(ball: BallState, field: Playfield, dt = BALL.step): void {
    if (!isMoving(ball)) return;
    ball.time += dt;
    if (ball.phase === "flying") fly(ball, field, dt);
    else roll(ball, field, dt);
    if (field.trees) hitTrees(ball, field.trees, dt);
    const { pos } = ball;
    if ((ball.phase === "rest" || ball.phase === "rolling") && field.ground.surface(pos[0], pos[2]) === "out") stop(ball, "out");
}

function stop(ball: BallState, phase: BallPhase): void {
    ball.phase = phase;
    ball.vel.fill(0);
    ball.spin.fill(0);
}

/** Gravity, drag, and the lift of a spinning ball. */
function fly(ball: BallState, field: Playfield, dt: number): void {
    const { pos: p, vel: v, spin: s } = ball;
    const air = [v[0] - (field.wind?.x ?? 0), v[1], v[2] - (field.wind?.z ?? 0)];
    const speed = Math.hypot(...air);
    const push = (0.5 * BALL.air * Math.PI * BALL.radius * BALL.radius * speed * speed) / BALL.mass;
    const acceleration = [0, -BALL.gravity, 0];
    if (speed > 1e-6) {
        for (let k = 0; k < 3; k++) acceleration[k] -= (push * BALL.drag * air[k]) / speed;
        const spin = Math.hypot(...s);
        const lift = Math.min(BALL.maxLift, (BALL.liftPerSpin * BALL.radius * spin) / speed);
        const side = [s[1] * air[2] - s[2] * air[1], s[2] * air[0] - s[0] * air[2], s[0] * air[1] - s[1] * air[0]];
        const length = Math.hypot(...side);
        if (length > 1e-9) for (let k = 0; k < 3; k++) acceleration[k] += (push * lift * side[k]) / length;
    }
    const decay = Math.pow(0.5, dt / BALL.spinHalfLife);
    for (let k = 0; k < 3; k++) {
        v[k] += acceleration[k] * dt;
        p[k] += v[k] * dt;
        s[k] *= decay;
    }
    const floor = field.ground.height(p[0], p[2]) + BALL.radius;
    if (p[1] > floor) return;
    p[1] = floor;
    ball.landed ??= [...p];
    touchDown(ball, field);
}

const normal = [0, 1, 0];

/** The ball meets the ground in flight: it bounces, or starts to roll. */
function touchDown(ball: BallState, field: Playfield): void {
    const { pos: p, vel: v, spin } = ball;
    const surface = field.ground.surface(p[0], p[2]);
    if (surface === "water") return stop(ball, "water");
    const n = field.ground.normal(p[0], p[2], normal);
    const into = v[0] * n[0] + v[1] * n[1] + v[2] * n[2];
    if (into >= 0) return;
    if (cupDistance(p, field) < BALL.cupRadius && -into < 4) return drop(ball, field);
    const feel = FEEL[surface];
    // Backspin bites: the faster it spins, the more speed along the ground it takes.
    const keep = feel.bounceKeep * (1 - 0.6 * Math.min(1, Math.hypot(spin[0], spin[2]) / 900));
    const out = -into * feel.restitution;
    for (let k = 0; k < 3; k++) {
        v[k] = (v[k] - into * n[k]) * keep + n[k] * out;
        spin[k] *= 0.4;
    }
    if (out >= BALL.rollBelow) return;
    // From skidding to rolling it keeps 5/7 of its speed, and less with backspin left.
    ball.phase = "rolling";
    const along = v[0] * n[0] + v[1] * n[1] + v[2] * n[2];
    const check = (5 / 7) * (1 - 0.6 * Math.min(1, Math.hypot(spin[0], spin[2]) / 250));
    for (let k = 0; k < 3; k++) v[k] = (v[k] - along * n[k]) * check;
}

/** The slope pulls the ball (5/7 of g for a rolling sphere) and the surface slows it. */
function roll(ball: BallState, field: Playfield, dt: number): void {
    const { pos: p, vel: v } = ball;
    const surface = field.ground.surface(p[0], p[2]);
    if (surface === "water") return stop(ball, "water");
    const n = field.ground.normal(p[0], p[2], normal);
    const pull = [BALL.gravity * n[1] * n[0] * (5 / 7), BALL.gravity * n[1] * n[2] * (5 / 7)];
    const speed = Math.hypot(v[0], v[2]), slowing = FEEL[surface].rolling;
    const kept = speed > 1e-6 ? 1 - Math.min(speed, slowing * dt) / speed : 1;
    v[0] = v[0] * kept + pull[0] * dt;
    v[2] = v[2] * kept + pull[1] * dt;
    p[0] += v[0] * dt;
    p[2] += v[2] * dt;
    const floor = field.ground.height(p[0], p[2]) + BALL.radius;
    v[1] = (floor - p[1]) / dt;
    // Over a crest, faster than the ground falls away: it takes off again.
    if (v[1] < -0.5 && speed > 3) {
        ball.phase = "flying";
        v[1] = 0;
        return;
    }
    p[1] = floor;
    const d = cupDistance(p, field);
    if (d < BALL.cupRadius) {
        if (speed < BALL.cupCatch) return drop(ball, field);
        if (!ball.lipped && speed > 1e-6) lipOut(ball, field, d);
    }
    if (Math.hypot(v[0], v[2]) < BALL.restBelow && Math.hypot(...pull) < slowing) stop(ball, "rest");
}

/** Too fast for the cup: it turns away from the centre and loses some speed, once. */
function lipOut(ball: BallState, field: Playfield, d: number): void {
    ball.lipped = true;
    const { pos: p, vel: v } = ball;
    const side = v[0] * (p[2] - field.cup.z) - v[2] * (p[0] - field.cup.x) >= 0 ? 1 : -1;
    const turn = side * 0.25 * (1 - d / BALL.cupRadius), c = Math.cos(turn) * 0.7, s = Math.sin(turn) * 0.7;
    [v[0], v[2]] = [v[0] * c - v[2] * s, v[0] * s + v[2] * c];
}

function cupDistance(p: number[], { cup }: Playfield): number {
    return Math.hypot(p[0] - cup.x, p[2] - cup.z);
}

function drop(ball: BallState, { cup, ground }: Playfield): void {
    stop(ball, "holed");
    ball.pos = [cup.x, ground.height(cup.x, cup.z) - 0.06, cup.z];
}

export interface ShotResult {
    /** Where it ended. */
    end: number[];
    /** Where it first landed. */
    carry: number[] | null;
    phase: BallPhase;
}

/** Plays a shot to its end, at most `maxTime` seconds, without showing it. */
export function simulate(field: Playfield, from: Spot, shot: Shot, maxTime = 30): ShotResult {
    const ball = restingBall(field.ground, from);
    hit(ball, shot);
    while (isMoving(ball) && ball.time < maxTime) stepBall(ball, field);
    return { end: ball.pos, carry: ball.landed, phase: ball.phase };
}
