import { ClassMetadata, ClassType, NumberRange, PhysicsWorld, RigidBodyBehaviour } from "omega-game-engine";
import { GameBehaviour } from "../core/GameBehaviour";
import { Quats, Vec, Vec3 } from "../core/Vec";
import { BALL, ThrowParams } from "../rules/throwing";
import { Lane } from "./Lane";

const GRAVITY = 9.81;
/** Change of speed at the contact point per unit of impulse, for a solid sphere: 1/m + R²/I = 3.5/m. */
const SLIP_PER_IMPULSE = 3.5;

/** The bowling ball: thrown with a speed, an angle and a spin, and dragged by the lane as it slides. */
export class Ball extends GameBehaviour {
    static metadata: ClassMetadata = {
        name: "Ball", type: ClassType.EntityBehaviour, path: "Bowling",
        description: "Throws the ball and makes the lane's oil slow, roll and hook it.",
    };

    /** The share of rolling speed it has when it leaves the hand: the rest is gained on the lane. */
    releaseRoll = new NumberRange(0.85, 0, 1, 0.01);

    private _body!: RigidBodyBehaviour;
    private _lane!: Lane;

    constructor() {
        super("Ball");
    }

    protected override onStart(): void {
        this._body = this.parent.getBehaviour(RigidBodyBehaviour)!;
        this._lane = this.need(Lane);
        this.own(PhysicsWorld.main!.onBeforeStep((dt) => this.slide(dt)));
    }

    get position(): Vec3 {
        return Vec.of(this.transform.worldPosition);
    }

    get speed(): number {
        return Vec.length(this._body.getLinearVelocity());
    }

    get isStill(): boolean {
        return this._body.isSleeping || (this.speed < 0.05 && Vec.length(this._body.getAngularVelocity()) < 0.2);
    }

    get visible(): boolean {
        return this.parent.show;
    }

    set visible(visible: boolean) {
        this.setShown(visible);
    }

    /** Waits at the foul line, `x` metres from the centre and `height` above its rest. */
    place(x: number, height = 0): void {
        this._body.teleport([x, BALL.radius + height, BALL.startZ], Quats.identity);
        this._body.setLinearVelocity([0, 0, 0]);
        this._body.setAngularVelocity([0, 0, 0]);
    }

    throw(t: ThrowParams): void {
        const forward: Vec3 = [Math.sin(t.angle), 0, -Math.cos(t.angle)];
        const left: Vec3 = [-forward[2], 0, forward[0]];
        // Side spin about the way it goes, plus a forward roll about the axis across it.
        const roll = -this.releaseRoll.value * t.speed / BALL.radius;
        this._body.setLinearVelocity(Vec.scale(forward, t.speed));
        this._body.setAngularVelocity(Vec.add(Vec.scale(forward, -t.spin), left, roll));
    }

    push(impulse: Vec3): void {
        this._body.applyImpulse(impulse);
    }

    /**
     * The lane's grip, one physics step. The ball touches the lane at a point
     * that slides at v + ω × r; friction acts against that, so a ball without
     * roll starts to roll, and side spin drags it across: the hook.
     */
    private slide(dt: number): void {
        if (!this._body.created || this._body.isSleeping) return;
        const p = this.transform.worldPosition;
        if (!this._lane.covers(p) || Math.abs(p[1] - BALL.radius + 0.008) > 0.012) return;
        const v = this._body.getLinearVelocity();
        const w = this._body.getAngularVelocity();
        const r = BALL.radius;
        const slipX = v[0] + w[2] * r, slipZ = v[2] - w[0] * r;
        const slip = Math.hypot(slipX, slipZ);
        if (slip < 1e-4) return;
        // No larger than what stops the sliding.
        const most = this._body.mass * slip / SLIP_PER_IMPULSE;
        const impulse = Math.min(this._lane.frictionAt(p[2]) * this._body.mass * GRAVITY * dt, most);
        const x = -slipX / slip * impulse, z = -slipZ / slip * impulse;
        this._body.applyImpulse([x, 0, z]);
        this._body.applyTorqueImpulse([-r * z, 0, r * x]);
    }
}
