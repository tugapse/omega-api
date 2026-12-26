import { ClassMetadata, ClassType, header, hidden, range, ScriptBehaviour, Signal, tooltip, unit } from "omega-game-engine";
import { Quat, Quats, Vec, Vec3 } from "../core/Vec";
import { BALL, BallState, hit, isMoving, Playfield, restingBall, Shot, stepBall } from "../rules/ballFlight";
import { Spot, Surface } from "../rules/surfaces";

/** At most this many steps a frame: after a hiccup the ball goes on from where it was. */
const MAX_STEPS = 60;
/** A point of the trail every so many steps. */
const TRAIL_STEPS = 4;

/** The ball: it flies, bounces and rolls by the rules in `rules/ballFlight`, with no physics engine. */
export class GolfBall extends ScriptBehaviour {
    static metadata: ClassMetadata = {
        name: "GolfBall", type: ClassType.EntityBehaviour, path: "Golf",
        description: "Flies, bounces and rolls over the course.",
    };

    @header("Speed")
    @tooltip("How much faster than real it flies: long shots take a while.")
    @range(0.5, 4, 0.1)
    flySpeed = 1.4;

    @tooltip("How much faster than real it rolls.")
    @range(0.5, 4, 0.1)
    rollSpeed = 1.2;

    @header("Look")
    @tooltip("The ball is drawn larger than real: this much higher, it does not sink into the ground.")
    @unit("m") @range(0, 0.1, 0.001)
    lift = 0.013;

    @tooltip("The most it turns in the picture. Faster, the dimples only flicker.")
    @unit("rad/s") @range(0, 60, 1)
    maxTurn = 14;

    @hidden readonly onLand = new Signal<{ surface: Surface; speed: number }>();
    @hidden readonly onTrunk = new Signal();
    @hidden readonly onLeaves = new Signal();
    @hidden readonly onStopped = new Signal<BallState>();
    /** It moved in this frame, of so many seconds. */
    @hidden readonly onMoved = new Signal<number>();

    private _state: BallState = {
        pos: [0, 0, 0], vel: [0, 0, 0], spin: [0, 0, 0], phase: "rest", time: 0, landed: null, trunkHits: 0, inLeaves: 0, lipped: false,
    };
    private _field: Playfield | null = null;
    private _pending = 0;
    private _trail: number[][] = [];
    private _turned: Quat = Quats.identity;

    get state(): Readonly<BallState> {
        return this._state;
    }

    get spot(): Spot {
        return { x: this._state.pos[0], z: this._state.pos[2] };
    }

    get moving(): boolean {
        return isMoving(this._state);
    }

    /** The points of the last flight. */
    get trail(): readonly number[][] {
        return this._trail;
    }

    place(field: Playfield, spot: Spot): void {
        this._field = field;
        this._state = restingBall(field.ground, spot);
        this._trail = [];
        this.show();
    }

    strike(shot: Shot): void {
        hit(this._state, shot);
        this._pending = 0;
        this._trail = [[...this._state.pos]];
    }

    override update(dt: number): void {
        if (!this._field || !this.moving) return;
        this._pending += dt * (this._state.phase === "flying" ? this.flySpeed : this.rollSpeed);
        for (let steps = 0; this._pending >= BALL.step && steps < MAX_STEPS && this.moving; steps++) {
            this._pending -= BALL.step;
            this.step(this._field);
            if (steps % TRAIL_STEPS === 0 && this._state.phase === "flying") this._trail.push([...this._state.pos]);
        }
        this.turn(dt);
        this.show();
        this.onMoved.emit(dt);
        if (!this.moving) this.onStopped.emit(this._state);
    }

    private step(field: Playfield): void {
        const ball = this._state, { landed, trunkHits, inLeaves } = ball;
        stepBall(ball, field);
        if (!landed && ball.landed) this.onLand.emit({ surface: field.ground.surface(ball.pos[0], ball.pos[2]), speed: Math.hypot(...ball.vel) });
        if (ball.trunkHits > trunkHits) this.onTrunk.emit();
        if (ball.inLeaves && !inLeaves) this.onLeaves.emit();
    }

    /** Turns as it rolls, or with the spin of the shot; no faster than the eye can follow. */
    private turn(dt: number): void {
        const { vel, spin, phase } = this._state, pace = this.rollSpeed / (BALL.radius + this.lift);
        const about: Vec3 = phase === "rolling" ? [vel[2] * pace, 0, -vel[0] * pace] : [spin[0], spin[1], spin[2]], speed = Math.hypot(...about);
        if (speed < 1e-3) return;
        this._turned = Quats.multiply(Quats.around(Vec.scale(about, 1 / speed), Math.min(speed, this.maxTurn) * dt), this._turned);
        this.transform.setLocalRotationQuat(this._turned);
    }

    private show(): void {
        const [x, y, z] = this._state.pos;
        this.transform.setLocalPosition(x, y + this.lift, z);
        this.parent.show = this._state.phase !== "holed";
    }
}
