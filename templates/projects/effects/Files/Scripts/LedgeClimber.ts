import {
    Animator, ClassMetadata, ClassType, PhysicsWorld, RigidBodyBehaviour, ScriptBehaviour,
    range, tooltip, unit,
} from "omega-game-engine";

/** Where the Hang and Climb clips have the edge, in metres: over the feet, and how far ahead the wall is. */
const EDGE = { high: 1.25, wall: 0.32 };
/** The Climb clip: how long it is, and how far ahead of where it hung the character ends. */
const CLIMB = { seconds: 0.9, ahead: 0.42 };
/** The Step Up clip, from the ground: how high the edge is in it, how long it is, and how far ahead it ends. */
const STEP = { high: 0.625, seconds: 0.65, ahead: 0.42 };
/** Lower than this is not a step to climb. */
const LOWEST_STEP = 0.25;
/** How tall the character stands, for what is over the edge. */
const TALL = 1.75;

const smooth = (a: number, b: number, t: number): number => {
    const x = Math.min(1, Math.max(0, (t - a) / (b - a)));
    return x * x * (3 - 2 * x);
};

type Point = [number, number, number];

/** What the keys ask for: a direction on the ground, in the world (0, 0: none), and a jump. */
export interface LedgeWish {
    x: number;
    z: number;
    jump: boolean;
}

/** An edge to hang from, or to step up: where the feet go, how high it is over them, and the direction to the wall. */
interface Ledge {
    feet: Point;
    high: number;
    x: number;
    z: number;
}

/**
 * Grabs the edge of a block in the air, hangs from it, and climbs it. On the
 * same entity as PlayerController, which asks it before each step of the physics.
 * Walking towards the wall or Space climbs; walking away lets go.
 *
 * On the ground, walking against an edge no higher than Step Height goes up it,
 * without a jump.
 */
export class LedgeClimber extends ScriptBehaviour {

    static metadata: ClassMetadata = {
        name: "LedgeClimber",
        type: ClassType.EntityBehaviour,
        path: "Scripts",
        description: "Grabs the edges the character reaches in the air and climbs them, and steps up low ones. Needs PlayerController with Use Physics.",
    };

    @range(0.1, 1, 0.05) @unit("m") @tooltip("How far from the wall it can grab the edge")
    reach = 0.35;

    @range(0, 1, 0.05) @unit("s") @tooltip("How long it hangs, at least, before it climbs")
    hangTime = 0.3;

    @range(0.5, 2, 0.05) @tooltip("How fast it climbs: 1 is as the clip was made")
    climbSpeed = 1;

    @range(0, 2, 0.05) @unit("s") @tooltip("How long after letting go it can grab again")
    pause = 0.5;

    @range(0, 1, 0.05) @unit("m") @tooltip("The highest edge it goes up from the ground just by walking against it. The Step Up clip was made for 0.6. 0: none")
    stepHeight = 0.8;

    private _ledge: Ledge | null = null;
    /** Going up from the ground, not from hanging. */
    private _stepping = false;
    /** How fast it was going ahead when it got up a step. */
    private _leaving = 0;
    private _climbing = false;
    /** Seconds hanging, or climbing. */
    private _time = 0;
    private _sinceDrop = 10;
    /** Where the last step was to take it. */
    private _at: Point = [0, 0, 0];
    private _animator?: Animator;

    protected override onStart(): void {
        this._animator = this.parent.getBehaviour(Animator);
        this._ledge = null;
        this._climbing = false;
        this._stepping = false;
        this._leaving = 0;
    }

    /** The speed to walk on with after the step just made: none if the player does not walk on. */
    get leaving(): number {
        return this._leaving;
    }

    /** Whether it holds the character: hanging or climbing. */
    get busy(): boolean {
        return this._ledge !== null;
    }

    /** How fast the Animator should play. */
    get pace(): number {
        return this._climbing ? this.climbSpeed : 1;
    }

    /** Before a step of the physics, on the ground: whether the character walks against a low edge, and goes up it. */
    startStep(wish: LedgeWish): boolean {
        if (!this.active || this._ledge || wish.jump) return false;
        this._ledge = this.findStep(wish);
        if (!this._ledge) return false;
        this._stepping = this._climbing = true;
        this._time = 0;
        this._at = this._ledge.feet;
        this._animator?.set("stepping", true);
        return true;
    }

    /** Before a step of the physics, in the air or already holding. True: it moved the body, nothing else should. */
    step(body: RigidBodyBehaviour, dt: number, wish: LedgeWish): boolean {
        this._sinceDrop += dt;
        this._leaving = 0;
        if (!this.active) return this.letGo();
        if (!this._ledge) {
            this._ledge = this._sinceDrop < this.pause ? null : this.findEdge(body, wish);
            if (!this._ledge) return false;
            this._climbing = false;
            this._time = 0;
            this._animator?.set("hanging", true);
        }
        this._time += dt * (this._climbing ? this.climbSpeed : 1);
        const ledge = this._ledge;
        if (this._stepping) return this.stepUp(body, ledge, dt, wish);
        if (!this._climbing) {
            const towards = wish.x * ledge.x + wish.z * ledge.z;
            if (towards < -0.5) return this.letGo();
            if (this._time >= this.hangTime && (wish.jump || towards > 0.5)) {
                this._climbing = true;
                this._time = 0;
                this._animator?.trigger("climb");
            }
        }
        const u = this._climbing ? this._time / CLIMB.seconds : 0;
        // The same numbers as the clip, so that the hands and feet stay where they hold.
        const up = EDGE.high * smooth(0.06, 0.74, u);
        const ahead = CLIMB.ahead * smooth(0.6, 0.95, u);
        this.moveTo(body, [ledge.feet[0] + ledge.x * ahead, ledge.feet[1] + up, ledge.feet[2] + ledge.z * ahead], dt);
        this.face(body, ledge);
        if (u >= 1) this.done();
        return true;
    }

    /** The Step Up clip's own numbers, for an edge as high as this one. */
    private stepUp(body: RigidBodyBehaviour, ledge: Ledge, dt: number, wish: LedgeWish): true {
        const u = this._time / STEP.seconds;
        const up = ledge.high * smooth(0.16, 0.68, u);
        const ahead = STEP.ahead * smooth(0.42, 0.95, u);
        const before = this._at;
        this.moveTo(body, [ledge.feet[0] + ledge.x * ahead, ledge.feet[1] + up, ledge.feet[2] + ledge.z * ahead], dt);
        this.face(body, ledge);
        // Both feet are up: who walks on does not stop first.
        const walksOn = u >= 0.86 && wish.x * ledge.x + wish.z * ledge.z > 0.3;
        if (walksOn) this._leaving = Math.hypot(this._at[0] - before[0], this._at[2] - before[2]) / dt;
        if (walksOn || u >= 1) this.done();
        return true;
    }

    private letGo(): false {
        if (this._ledge) this._sinceDrop = 0;
        this.done();
        return false;
    }

    private done(): void {
        if (this._ledge) this._animator?.set(this._stepping ? "stepping" : "hanging", false);
        this._ledge = null;
        this._stepping = false;
        this._climbing = false;
    }

    /**
     * Gives the body the speed that takes it there: the climb's own, and a part of what it is off by. Only a
     * part, because what is drawn, and read here, is up to a step behind the physics.
     */
    private moveTo(body: RigidBodyBehaviour, to: Point, dt: number): void {
        const now = this.transform.worldPosition;
        const from = this._climbing ? this._at : to;
        const part = this._climbing ? 0.15 : 0.35;
        const speed = to.map((v, i) => (v - from[i] + (from[i] - now[i]) * part) / dt);
        const slower = this._climbing ? 1 : Math.min(1, 3.5 / (Math.hypot(...speed) || 1));
        this._at = to;
        // The step adds gravity: it is taken out beforehand.
        const gravity = (PhysicsWorld.main?.gravity[1] ?? -9.81) * body.gravityScale;
        body.setLinearVelocity([speed[0] * slower, speed[1] * slower - gravity * dt, speed[2] * slower]);
    }

    private face(body: RigidBodyBehaviour, ledge: Ledge): void {
        const [x, , z] = this.transform.forward;
        const missing = Math.atan2(ledge.x, ledge.z) - Math.atan2(x, z);
        body.setAngularVelocity([0, Math.atan2(Math.sin(missing), Math.cos(missing)) * 15, 0]);
    }

    /** An edge in front of the character, at the height of its hands, with room to hang below and to stand on. */
    private findEdge(body: RigidBodyBehaviour, wish: LedgeWish): Ledge | null {
        // Still going up: it may get higher than the edge.
        if (body.getLinearVelocity()[1] > 0.5) return null;
        const [x, y, z] = this.transform.worldPosition;
        const [fx, , fz] = this.transform.forward;
        const flat = Math.hypot(fx, fz) || 1;
        const wall = this.ray([x, y + EDGE.high - 0.35, z], [fx / flat, 0, fz / flat], EDGE.wall + this.reach);
        if (!wall || Math.abs(wall.normal[1]) > 0.3) return null;
        const side = Math.hypot(wall.normal[0], wall.normal[2]);
        const [dx, dz] = [-wall.normal[0] / side, -wall.normal[2] / side];
        // Facing the wall, and not walking away from it.
        if ((fx * dx + fz * dz) / flat < 0.6 || wish.x * dx + wish.z * dz < -0.3) return null;

        const above = 0.5;
        const over: Point = [wall.point[0] + dx * 0.12, y + EDGE.high + above, wall.point[2] + dz * 0.12];
        const top = this.ray(over, [0, -1, 0], above + 0.35);
        // Nothing there, a wall that goes on, or too steep to hold.
        if (!top || top.distance < 0.01 || top.normal[1] < 0.9) return null;
        // It would hang still while what it holds goes away.
        if (top.entity.getBehaviour(RigidBodyBehaviour)) return null;
        const edge = top.point[1];
        if (edge - y > EDGE.high + 0.06) return null;

        const feet: Point = [wall.point[0] - dx * EDGE.wall, edge - EDGE.high, wall.point[2] - dz * EDGE.wall];
        // The ground under it is higher than the feet would hang.
        if (this.ray([feet[0], y + 0.5, feet[2]], [0, -1, 0], y + 0.5 - feet[1])) return null;
        const inside = EDGE.wall - CLIMB.ahead;
        const stand: Point = [wall.point[0] - dx * inside, edge + 0.05, wall.point[2] - dz * inside];
        if (this.ray(stand, [0, 1, 0], TALL)) return null;
        if (this.ray([feet[0], edge + 0.9, feet[2]], [dx, 0, dz], CLIMB.ahead + 0.3)) return null;
        return { feet, high: EDGE.high, x: dx, z: dz };
    }

    /** A low edge right ahead of where the character walks on the ground, with room to stand on it. */
    private findStep(wish: LedgeWish): Ledge | null {
        const wished = Math.hypot(wish.x, wish.z);
        if (this.stepHeight < LOWEST_STEP || wished < 0.3) return null;
        const [x, y, z] = this.transform.worldPosition;
        const [fx, , fz] = this.transform.forward;
        const flat = Math.hypot(fx, fz) || 1;
        const ahead: Point = [fx / flat, 0, fz / flat];
        const near = EDGE.wall + 0.12;
        // Low, and higher up for a slab with nothing under it.
        const wall = this.ray([x, y + 0.2, z], ahead, near) ?? this.ray([x, y + 0.45, z], ahead, near);
        if (!wall || Math.abs(wall.normal[1]) > 0.3) return null;
        const side = Math.hypot(wall.normal[0], wall.normal[2]);
        const [dx, dz] = [-wall.normal[0] / side, -wall.normal[2] / side];
        // Straight at it, more or less: along a wall it only walks past.
        if ((fx * dx + fz * dz) / flat < 0.75 || (wish.x * dx + wish.z * dz) / wished < 0.7) return null;

        const over: Point = [wall.point[0] + dx * 0.12, y + this.stepHeight + 0.3, wall.point[2] + dz * 0.12];
        const top = this.ray(over, [0, -1, 0], this.stepHeight + 0.3);
        if (!top || top.distance < 0.01 || top.normal[1] < 0.9 || top.entity.getBehaviour(RigidBodyBehaviour)) return null;
        const high = top.point[1] - y;
        if (high < LOWEST_STEP || high > this.stepHeight + 0.02) return null;

        const feet: Point = [wall.point[0] - dx * EDGE.wall, y, wall.point[2] - dz * EDGE.wall];
        const inside = EDGE.wall - STEP.ahead;
        const stand: Point = [wall.point[0] - dx * inside, top.point[1] + 0.05, wall.point[2] - dz * inside];
        // Room over where it is, over the edge, and between the two.
        if (this.ray([feet[0], y + 0.5, feet[2]], [0, 1, 0], TALL + high - 0.5) || this.ray(stand, [0, 1, 0], TALL)) return null;
        if (this.ray([feet[0], top.point[1] + 0.9, feet[2]], [dx, 0, dz], STEP.ahead + 0.3)) return null;
        return { feet, high, x: dx, z: dz };
    }

    private ray(from: Point, way: Point, far: number) {
        return PhysicsWorld.main?.raycast(from, way, far, true, this.parent) ?? null;
    }
}
