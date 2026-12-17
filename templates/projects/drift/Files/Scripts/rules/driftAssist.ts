import { AssistedDrift, BOOST, Car, CarInput, driftAngle, forwardSpeed, speedOf } from "./car";

const GRAVITY = 9.81;

/**
 * The drift assist. At speed, the handbrake with the wheel turned (in either
 * order), full lock held a moment, or a slide past `enterAngle`, starts an
 * assisted drift (held as long as the handbrake is): the
 * game holds the car sideways and carries it round the bend. Steering into
 * the bend deepens the angle and tightens the line, letting go holds a middle
 * angle, steering out of it (or braking) ends the drift. The throttle keeps
 * the speed up; off it, the slide scrubs speed.
 */
export const ASSIST = {
    /** Fastest it starts from (m/s), and below what speed it ends. */
    enterSpeed: 7,
    exitSpeed: 7,
    /** How much the wheel must be turned to start one (0 to 1). */
    enterSteer: 0.2,
    /** Full lock (past `lockSteer`) held this long (s) above `lockSpeed` (m/s) starts one too. */
    lockSteer: 0.85,
    lockTime: 0.25,
    lockSpeed: 13,
    /** A free slide past this angle (rad) is taken over too. */
    enterAngle: 0.21,
    /** The angle held (rad) steering out, letting go and steering in. */
    angleOut: 0.1,
    angleMid: 0.42,
    angleIn: 0.7,
    /** How quickly (1/s) the nose swings to the angle wanted. */
    swing: 7,
    /**
     * How fast (rad/s) the slide carries the car round, letting go and steering
     * in, whatever the speed (an arcade turn), but never past `holdMax` g.
     */
    rateMid: 0.5,
    rateIn: 1.05,
    holdMax: 2.4,
    /** The throttle's push in a slide (share of the drive), and the scrub off it (share of g at 90°). */
    push: 0.55,
    scrub: 0.55,
    /** It ends once back under `endAngle` (rad), after `settle` s or steering out for `outTime` s. */
    outTime: 0.18,
    endAngle: 0.12,
    settle: 0.35,
    /** After a drift ends, a free slide cannot start another for this long (s); the handbrake can. */
    cool: 0.8,
    /** The handbrake alone starts a drift where the guide bends more than this (1/m: a 90 m radius). */
    guideFrom: 1 / 90,
    /** With the wheel under this (0 to 1), a drift follows the guide. */
    guideSteer: 0.25,
};

/** Ends an assisted drift (a wall hit does it too). */
export function endDrift(c: Car): void {
    if (c.drift) c.cool = ASSIST.cool;
    c.drift = null;
}

/** Whether this step starts an assisted drift, and which way. */
export function driftStart(c: Car, input: CarInput): number {
    if (!c.assist || c.drift || c.reversing) return 0;
    const u = forwardSpeed(c);
    if (u < ASSIST.enterSpeed) return 0;
    // The handbrake alone in a bend, with the guide: the way the road goes.
    if (input.handbrake && Math.abs(input.steer) < ASSIST.enterSteer && input.guide !== undefined && Math.abs(input.guide) > ASSIST.guideFrom) return Math.sign(input.guide);
    if (Math.abs(input.steer) < ASSIST.enterSteer) return 0;
    const turn = input.steer > 0 ? -1 : 1;
    if (input.handbrake) return turn;
    if (c.cool > 0) return 0;
    // Full lock held at speed.
    if (c.lock >= ASSIST.lockTime && u > ASSIST.lockSpeed) return turn;
    // A free slide the same way the wheel turns.
    const angle = driftAngle(c);
    if (Math.abs(angle) > ASSIST.enterAngle && -Math.sign(angle) === turn) return turn;
    return 0;
}

/** One fixed step of an assisted drift: the car swung to the angle wanted and carried round. */
export function stepDrift(c: Car, d: AssistedDrift, input: CarInput, dt: number): void {
    const s = c.spec, a = ASSIST;
    d.time += dt;
    // How much the player steers into the bend (1), lets go (0) or steers out (-1);
    // with the handbrake held the slide never ends by steering out.
    const into = input.handbrake ? Math.max(-0.4, -input.steer * d.turn) : -input.steer * d.turn;
    d.out = into < -0.5 ? d.out + dt : 0;
    const speed = speedOf(c);
    let dir = Math.atan2(c.vy, c.vx);
    let angle = into >= 0 ? a.angleMid + (a.angleIn - a.angleMid) * into : a.angleMid + (a.angleMid - a.angleOut) * into;
    let rate = into >= 0 ? a.rateMid + (a.rateIn - a.rateMid) * into : a.rateMid * (1 + into * 0.8);
    const cap = (a.holdMax * GRAVITY) / Math.max(speed, 1);
    // Following the guide (the wheel let go): the turn the road wants, slowing if it is too tight.
    let tooFast = 0;
    const guided = input.guide !== undefined && Math.abs(input.steer) < a.guideSteer;
    if (guided) {
        // The road turns the other way (an S): swing the car across into the next bend.
        if (input.guide! * d.turn < -a.guideFrom * 1.5) { d.turn = -d.turn; d.time = 0; }
        const want = Math.max(0, input.guide! * d.turn * speed);
        rate = want;
        const deep = clamp((want - a.rateMid) / (a.rateIn - a.rateMid), 0, 1);
        // Straight ahead with the handbrake let go: straighten out and end.
        angle = !input.handbrake && want < a.rateMid * 0.5 ? a.angleOut * 0.5 : a.angleMid + (a.angleIn - a.angleMid) * deep;
        d.out = angle < a.angleOut ? d.out + dt : 0;
        if (want > cap) tooFast = Math.min(14, (want - cap) * speed * 1.5);
    }
    // Carried round: the velocity turns at that rate.
    dir += d.turn * Math.min(rate, cap) * c.surfaceGrip * dt;
    // The nose swings ahead of the motion, into the bend.
    const want = dir + d.turn * angle;
    const before = c.heading;
    const diff = Math.atan2(Math.sin(want - c.heading), Math.cos(want - c.heading));
    c.heading += diff * Math.min(1, a.swing * dt);
    c.spin = (c.heading - before) / dt;
    // Speed: the throttle pushes, the slide scrubs, the air drags; braking ends it.
    const slide = Math.abs(Math.sin(c.heading - dir));
    const boost = c.boost > 0 ? BOOST : 1;
    const push = (Math.min(s.drive, s.power / Math.max(1, speed)) * boost * a.push * input.throttle * Math.max(0, Math.min(1, (s.top * boost - speed) / 2))) / s.mass;
    const drag = a.scrub * GRAVITY * slide * (1 - 0.6 * input.throttle) + (s.drag * speed * speed + c.surfaceDrag * speed) / s.mass + tooFast;
    const v = Math.max(0, speed + (push - drag) * dt);
    c.vx = Math.cos(dir) * v;
    c.vy = Math.sin(dir) * v;
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    // The front wheels point along the motion (countersteer), for the look.
    const lock = Math.atan2(Math.sin(dir - c.heading), Math.cos(dir - c.heading));
    c.wheel += Math.max(-s.steerRate * dt, Math.min(s.steerRate * dt, lock - c.wheel));
    c.slip = -d.turn * slide;
    c.rearLoad = 1.2;
    const now = Math.abs(driftAngle(c));
    if (!input.handbrake && now < a.endAngle && (d.time > a.settle || d.out > a.outTime)) {
        // Straightened out: lined up with the motion, no spin left to swing the tail the other way.
        c.heading = dir;
        c.spin = 0;
        endDrift(c);
    } else if (v < a.exitSpeed || input.brake > 0.5) {
        // Braked or too slow: back to the tyres, with the spin calmed.
        c.spin *= 0.3;
        endDrift(c);
    }
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
