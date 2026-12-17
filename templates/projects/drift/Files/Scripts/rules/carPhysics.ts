import { BOOST, Car, CarInput, STEP } from "./car";
import { ASSIST, driftStart, stepDrift } from "./driftAssist";

const GRAVITY = 9.81;

/**
 * One fixed step of a bicycle model (one front and one rear axle): the tyres
 * push sideways against their slip, up to what their grip allows. Power at the
 * rear eats into the rear tyres' grip, so the throttle and the handbrake swing
 * the tail out, and steering against the slide holds it or straightens it.
 */
export function stepCar(c: Car, input: CarInput, dt = STEP): void {
    c.cool = Math.max(0, c.cool - dt);
    c.boost = Math.max(0, c.boost - dt);
    if (c.drift || c.cool > 0) c.lock = -1;
    else if (Math.abs(input.steer) <= ASSIST.lockSteer) c.lock = 0;
    else if (c.lock >= 0) c.lock += dt;
    const start = driftStart(c, input);
    if (start) c.drift = { turn: start, time: 0, out: 0 };
    if (c.drift) { stepDrift(c, c.drift, input, dt); return; }
    const s = c.spec;
    const cos = Math.cos(c.heading), sin = Math.sin(c.heading);
    // In the car's frame: u along the nose, w to its left.
    let u = c.vx * cos + c.vy * sin;
    let w = -c.vx * sin + c.vy * cos;
    const speed = Math.hypot(u, w);

    // Steering: less lock at speed; the wheels turn at a set rate.
    const lock = s.steerLow + (s.steerHigh - s.steerLow) * clamp(speed / s.top, 0, 1);
    const want = -clamp(input.steer, -1, 1) * lock;
    const turn = s.steerRate * dt;
    c.wheel += clamp(want - c.wheel, -turn, turn);

    // Going backwards: hold the brake once stopped; the throttle ends it.
    if (input.throttle > 0.05) c.reversing = false;
    else if (input.brake > 0.05 && u < 0.5) c.reversing = true;
    if (input.brake < 0.05 && u > -0.5) c.reversing = false;

    // Each axle carries half the weight (no load transfer: steadier for an arcade).
    const load = (s.mass * GRAVITY) / 2;
    const grip = c.surfaceGrip;
    const maxFront = s.gripFront * grip * load;
    const maxRear = (input.handbrake ? s.gripHandbrake : s.gripRear) * grip * load;

    // Slip angles, with a floor on the speed under them so a crawl is not twitchy.
    const along = Math.max(Math.abs(u), 4);
    const back = u < 0 ? -1 : 1;
    const slipFront = Math.atan2(w + c.spin * s.front, along) - c.wheel * back;
    const slipRear = Math.atan2(w - c.spin * s.rear, along);
    let sideFront = clamp(-s.stiffness * load * slipFront, -maxFront, maxFront);
    let sideRear = clamp(-s.stiffness * load * slipRear, -maxRear, maxRear);

    // Drive at the rear wheels; the brakes on all four (60% front), the handbrake at the rear.
    let push = 0, stopFront = 0;
    if (c.reversing) push = -s.drive * s.reverse * input.brake * clamp(1 - Math.abs(u) / (s.top * 0.3), 0, 1);
    else {
        const boost = c.boost > 0 ? BOOST : 1;
        push = Math.min(s.drive, s.power / Math.max(1, u)) * boost * clamp(input.throttle, 0, 1) * clamp((s.top * boost - u) / 2, 0, 1);
        if (input.brake > 0 && Math.abs(u) > 0.05) {
            const f = Math.sign(u) * s.brake * input.brake * Math.min(1, Math.abs(u) / 0.5);
            push -= f * 0.4;
            stopFront = -f * 0.6;
        }
    }
    if (input.handbrake && Math.abs(u) > 0.05) push -= Math.sign(u) * s.brake * 0.35 * Math.min(1, Math.abs(u) / 0.5);
    // Each axle's tyres share their grip between the push along and the hold across.
    const share = (along: number, side: number, max: number): [number, number, number] => {
        const used = Math.hypot(along, side);
        if (used <= max) return [along, side, used / Math.max(1, max)];
        const k = max / used;
        return [along * k, side * k, used / Math.max(1, max)];
    };
    [stopFront, sideFront] = share(stopFront, sideFront, maxFront);
    [push, sideRear, c.rearLoad] = share(push, sideRear, maxRear);
    // Rolling resistance, ground drag and air.
    const resist = s.rolling + c.surfaceDrag;
    const ws = Math.sin(c.wheel), wc = Math.cos(c.wheel);
    const frontU = stopFront * wc - sideFront * ws, frontW = stopFront * ws + sideFront * wc;
    // A flat rolling drag too, so a coasting car stops (fading in from a standstill).
    const flat = Math.min(1, speed) * s.mass * 0.15 / Math.max(speed, 1e-6);
    const fu = push + frontU - resist * u - s.drag * u * speed - flat * u;
    const fw = sideRear + frontW - resist * w * 0.2 - s.drag * w * speed - flat * w;
    let torque = frontW * s.front - sideRear * s.rear;
    // The slide assist: going forwards, past the angle, back towards the velocity.
    if (u > 2 && speed > 6) {
        const angle = Math.atan2(w, u);
        const past = Math.abs(angle) - s.assistFrom;
        if (past > 0) torque += Math.sign(angle) * past * s.assist * Math.min(1, speed / 12);
    }

    u += (fu / s.mass) * dt;
    w += (fw / s.mass) * dt;
    c.spin += (torque / s.inertia) * dt;
    // At a crawl, settle instead of creeping.
    if (speed < 0.5 && input.throttle < 0.05 && !c.reversing) { u *= 0.9; w *= 0.9; c.spin *= 0.9; }

    c.heading += c.spin * dt;
    // Back to the plane (the frame of the step's start: the velocity only turns by the tyres' forces).
    c.vx = u * cos - w * sin;
    c.vy = u * sin + w * cos;
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    c.slip = slipRear;
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
