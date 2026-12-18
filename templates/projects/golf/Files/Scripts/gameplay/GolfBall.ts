import { ClassMetadata, ClassType, NumberRange } from "omega-game-engine";
import { GameBehaviour } from "../core/GameBehaviour";
import { Signal } from "../core/Signal";
import { BALL, BallState, hit, isMoving, Playfield, restingBall, Shot, stepBall } from "../rules/ballFlight";
import { Spot, Surface } from "../rules/surfaces";

/** At most this many steps a frame: after a hiccup the ball goes on from where it was. */
const MAX_STEPS = 60;
/** A point of the trail every so many steps. */
const TRAIL_STEPS = 4;

/** The ball: it flies, bounces and rolls by the rules in `rules/ballFlight`, with no physics engine. */
export class GolfBall extends GameBehaviour {
    static metadata: ClassMetadata = {
        name: "GolfBall", type: ClassType.EntityBehaviour, path: "Golf",
        description: "Flies, bounces and rolls over the course.",
    };

    /** How much faster than real it flies and rolls: long shots take a while. */
    flySpeed = new NumberRange(1.4, 0.5, 4, 0.1);
    rollSpeed = new NumberRange(1.2, 0.5, 4, 0.1);
    /** The ball is drawn larger than real: this much higher, it does not sink into the ground. Metres. */
    lift = new NumberRange(0.013, 0, 0.1, 0.001);

    readonly onLand = new Signal<{ surface: Surface; speed: number }>();
    readonly onTrunk = new Signal();
    readonly onLeaves = new Signal();
    readonly onStopped = new Signal<BallState>();

    private _state: BallState = {
        pos: [0, 0, 0], vel: [0, 0, 0], spin: [0, 0, 0], phase: "rest", time: 0, landed: null, trunkHits: 0, inLeaves: 0, lipped: false,
    };
    private _field: Playfield | null = null;
    private _pending = 0;
    private _trail: number[][] = [];

    constructor() {
        super("GolfBall");
    }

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

    protected override onUpdate(dt: number): void {
        if (!this._field || !this.moving) return;
        this._pending += dt * (this._state.phase === "flying" ? this.flySpeed : this.rollSpeed).value;
        for (let steps = 0; this._pending >= BALL.step && steps < MAX_STEPS && this.moving; steps++) {
            this._pending -= BALL.step;
            this.step(this._field);
            if (steps % TRAIL_STEPS === 0 && this._state.phase === "flying") this._trail.push([...this._state.pos]);
        }
        this.show();
        if (!this.moving) this.onStopped.emit(this._state);
    }

    private step(field: Playfield): void {
        const ball = this._state, { landed, trunkHits, inLeaves } = ball;
        stepBall(ball, field);
        if (!landed && ball.landed) this.onLand.emit({ surface: field.ground.surface(ball.pos[0], ball.pos[2]), speed: Math.hypot(...ball.vel) });
        if (ball.trunkHits > trunkHits) this.onTrunk.emit();
        if (ball.inLeaves && !inLeaves) this.onLeaves.emit();
    }

    private show(): void {
        const [x, y, z] = this._state.pos;
        this.transform.setLocalPosition(x, y + this.lift.value, z);
        this.parent.show = this._state.phase !== "holed";
    }
}
