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
    const forwardX = Math.sin(shot.direction), forwardZ = -Math.cos(shot.direction);
    const levelSpeed = Math.cos(shot.launch) * shot.speed, upSpeed = Math.sin(shot.launch) * shot.speed;
    Object.assign(ball, {
        vel: [forwardX * levelSpeed, upSpeed, forwardZ * levelSpeed],
        spin: [-forwardZ * shot.backspin, -shot.sidespin, forwardX * shot.backspin],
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
    const onGround = ball.phase === "rest" || ball.phase === "rolling";
    if (onGround && field.ground.surface(ball.pos[0], ball.pos[2]) === "out") stop(ball, "out");
}

function stop(ball: BallState, phase: BallPhase): void {
    ball.phase = phase;
    ball.vel.fill(0);
    ball.spin.fill(0);
}

// --- In the air ---

function fly(ball: BallState, field: Playfield, dt: number): void {
    const { pos, vel, spin } = ball;
    const acceleration = airForces(vel, spin, field.wind);
    const spinKept = Math.pow(0.5, dt / BALL.spinHalfLife);
    for (let axis = 0; axis < 3; axis++) {
        vel[axis] += acceleration[axis] * dt;
        pos[axis] += vel[axis] * dt;
        spin[axis] *= spinKept;
    }

    const floor = field.ground.height(pos[0], pos[2]) + BALL.radius;
    if (pos[1] > floor) return;
    pos[1] = floor;
    ball.landed ??= [...pos];
    touchDown(ball, field);
}

/** Gravity, the drag of the air, and the lift of a spinning ball. An acceleration, in m/s². */
function airForces(vel: number[], spin: number[], wind: Spot = STILL_AIR): number[] {
    const acceleration = [0, -BALL.gravity, 0];
    // What counts is how fast it goes through the air, and the air may be moving.
    const air = [vel[0] - wind.x, vel[1], vel[2] - wind.z];
    const speed = Math.hypot(...air);
    if (speed <= 1e-6) return acceleration;

    const crossSection = Math.PI * BALL.radius * BALL.radius;
    const push = (0.5 * BALL.air * crossSection * speed * speed) / BALL.mass;
    const drag = push * BALL.drag;
    for (let axis = 0; axis < 3; axis++) acceleration[axis] -= (drag * air[axis]) / speed;

    // The lift goes across both the axis of the spin and the way of the ball: up with backspin, sideways with sidespin.
    const side = [spin[1] * air[2] - spin[2] * air[1], spin[2] * air[0] - spin[0] * air[2], spin[0] * air[1] - spin[1] * air[0]];
    const sideLength = Math.hypot(...side);
    if (sideLength <= 1e-9) return acceleration;
    const spinRatio = (BALL.radius * Math.hypot(...spin)) / speed;
    const lift = push * Math.min(BALL.maxLift, BALL.liftPerSpin * spinRatio);
    for (let axis = 0; axis < 3; axis++) acceleration[axis] += (lift * side[axis]) / sideLength;
    return acceleration;
}

const STILL_AIR: Spot = { x: 0, z: 0 };
const normal = [0, 1, 0];

/** The ball meets the ground in flight: it bounces, or starts to roll. */
function touchDown(ball: BallState, field: Playfield): void {
    const { pos, vel, spin } = ball;
    const surface = field.ground.surface(pos[0], pos[2]);
    if (surface === "water") return stop(ball, "water");

    const up = field.ground.normal(pos[0], pos[2], normal);
    // The speed away from the ground: below 0 it goes into it.
    const upSpeed = dot(vel, up);
    if (upSpeed >= 0) return;
    if (metresToCup(pos, field) < BALL.cupRadius && -upSpeed < 4) return drop(ball, field);

    const { bounceKeep, restitution } = FEEL[surface];
    // Backspin bites: the faster it spins, the more speed along the ground it takes.
    const kept = bounceKeep * (1 - 0.6 * spinShare(spin, 900));
    const bounceSpeed = -upSpeed * restitution;
    for (let axis = 0; axis < 3; axis++) {
        const alongGround = vel[axis] - upSpeed * up[axis];
        vel[axis] = alongGround * kept + up[axis] * bounceSpeed;
        spin[axis] *= 0.4;
    }
    if (bounceSpeed < BALL.rollBelow) startRolling(ball, up);
}

/** From skidding to rolling it keeps 5/7 of its speed, and less with backspin left. */
function startRolling(ball: BallState, up: number[]): void {
    const { vel, spin } = ball;
    const kept = (5 / 7) * (1 - 0.6 * spinShare(spin, 250));
    const upSpeed = dot(vel, up);
    ball.phase = "rolling";
    for (let axis = 0; axis < 3; axis++) vel[axis] = (vel[axis] - upSpeed * up[axis]) * kept;
}

/** How much backspin it has: 1 at `most` rad/s and above. */
function spinShare(spin: number[], most: number): number {
    return Math.min(1, Math.hypot(spin[0], spin[2]) / most);
}

function dot(a: number[], b: number[]): number {
    return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

// --- On the ground ---

/** The slope pulls the ball (5/7 of gravity, for a rolling sphere) and the surface slows it. */
function roll(ball: BallState, field: Playfield, dt: number): void {
    const { pos, vel } = ball;
    const surface = field.ground.surface(pos[0], pos[2]);
    if (surface === "water") return stop(ball, "water");

    const up = field.ground.normal(pos[0], pos[2], normal);
    const pullX = BALL.gravity * up[1] * up[0] * (5 / 7), pullZ = BALL.gravity * up[1] * up[2] * (5 / 7);
    const speed = Math.hypot(vel[0], vel[2]), slowing = FEEL[surface].rolling;
    const kept = speed > 1e-6 ? 1 - Math.min(speed, slowing * dt) / speed : 1;
    vel[0] = vel[0] * kept + pullX * dt;
    vel[2] = vel[2] * kept + pullZ * dt;
    pos[0] += vel[0] * dt;
    pos[2] += vel[2] * dt;

    const floor = field.ground.height(pos[0], pos[2]) + BALL.radius;
    vel[1] = (floor - pos[1]) / dt;
    const overCrest = vel[1] < -0.5 && speed > 3;
    if (overCrest) {
        // The ground falls away faster than the ball: it takes off again.
        ball.phase = "flying";
        vel[1] = 0;
        return;
    }
    pos[1] = floor;

    if (metresToCup(pos, field) < BALL.cupRadius) {
        if (speed < BALL.cupCatch) return drop(ball, field);
        if (!ball.lipped && speed > 1e-6) lipOut(ball, field);
    }
    const isSlow = Math.hypot(vel[0], vel[2]) < BALL.restBelow;
    const slopeHolds = Math.hypot(pullX, pullZ) < slowing;
    if (isSlow && slopeHolds) stop(ball, "rest");
}

// --- The cup ---

/** Too fast for the cup: it turns away from the middle of it and loses some speed, once. */
function lipOut(ball: BallState, field: Playfield): void {
    const { pos, vel } = ball, { cup } = field;
    ball.lipped = true;
    const passesOnRight = vel[0] * (pos[2] - cup.z) - vel[2] * (pos[0] - cup.x) >= 0;
    // The nearer to the middle, the more it turns. Radians.
    const turn = (passesOnRight ? 1 : -1) * 0.25 * (1 - metresToCup(pos, field) / BALL.cupRadius);
    const cos = Math.cos(turn) * 0.7, sin = Math.sin(turn) * 0.7;
    [vel[0], vel[2]] = [vel[0] * cos - vel[2] * sin, vel[0] * sin + vel[2] * cos];
}

function metresToCup(pos: number[], { cup }: Playfield): number {
    return Math.hypot(pos[0] - cup.x, pos[2] - cup.z);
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
