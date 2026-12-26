import { ClassMetadata, ClassType, PhysicsWorld, RigidBodyBehaviour, ScriptBehaviour, range, tooltip, unit } from "omega-game-engine";
import { PlayerController } from "./PlayerController";

/**
 * A platform that carries the player up and down. It leaves a moment after the
 * player steps on it, and waits at the other end until the player steps off. It
 * also comes to a player who waits by it at its other end, and stops, on the way
 * down, over one who is under it.
 *
 * It starts at the bottom, where the entity is. It needs a kinematic Rigid Body
 * and a box Collider of the size of the entity's scale.
 */
export class Elevator extends ScriptBehaviour {

    static metadata: ClassMetadata = {
        name: "Elevator",
        type: ClassType.EntityBehaviour,
        path: "Scripts",
        description: "Carries the player up and down, and comes when the player is near.",
    };

    @range(1, 50, 0.1) @unit("m") @tooltip("How far up it goes from where it starts")
    rise = 10;

    @range(0.5, 10, 0.1) @unit("m/s")
    speed = 5;

    @range(0.5, 4, 0.1) @unit("m/s²") @tooltip("How softly it starts and stops")
    acceleration = 3;

    @range(0, 5, 0.1) @unit("s") @tooltip("How long it waits before it leaves")
    wait = 0.6;

    @range(0, 20, 0.5) @unit("m") @tooltip("It comes to a player this near, at its other end. 0: only carries")
    callDistance = 4;

    private _player: PlayerController | null = null;
    private _bottom: [number, number, number] = [0, 0, 0];
    /** How far up it is, where it goes, and how fast. */
    private _up = 0;
    private _to = 0;
    private _speed = 0;
    /** How far up it was before the last step, to draw it between the two as the bodies are. */
    private _before = 0;
    private _ready = 0;
    /** It brought the player: it stays until the player steps off. */
    private _brought = false;

    protected override onStart(): void {
        const [x, y, z] = this.transform.worldPosition;
        this._bottom = [x, y, z];
        this._up = this._to = this._speed = this._before = this._ready = 0;
        this._brought = false;
        this._player = null;
        for (const entity of this.scene.objects) this._player ??= entity.getBehaviour(PlayerController) ?? null;
        if (!this.parent.getBehaviour(RigidBodyBehaviour)) console.error("Elevator: it needs a kinematic Rigid Body on the same entity.");
        const world = PhysicsWorld.main;
        if (world) this.own(world.onBeforeStep((dt) => this.beforeStep(dt)));
    }

    override update(elapsed: number): void {
        super.update(elapsed);
        const world = PhysicsWorld.main;
        if (!world) return;
        // Drawn a part of a step behind, like what stands on it: or the two would shake against each other.
        const part = world.interpolate ? world["accumulator"] / world.fixedTimeStep : 1;
        this.place(this._before + (this._up - this._before) * part);
    }

    private beforeStep(dt: number): void {
        this._before = this._up;
        this.decide(dt);
        this.move(dt);
        this.place(this._up);
    }

    /** Where to go, when it is at one of its ends. */
    private decide(dt: number): void {
        if (this._up !== this._to) return;
        const other = this._to === 0 ? this.rise : 0;
        const on = this.carries();
        if (!on) this._brought = false;
        const leaves = on ? !this._brought : this.isCalledTo(other);
        this._ready = leaves ? this._ready + dt : 0;
        if (this._ready < this.wait) return;
        this._ready = 0;
        this._to = other;
        this._brought = on;
    }

    private move(dt: number): void {
        const left = this._to - this._up;
        if (left === 0) return;
        if (left < 0 && this.isOver()) {
            this._speed = 0;
            return;
        }
        // As fast as it can still stop from.
        const most = Math.min(this.speed, Math.sqrt(2 * this.acceleration * Math.abs(left)));
        this._speed = Math.min(most, this._speed + this.acceleration * dt);
        const step = Math.max(this._speed * dt, 0.001);
        this._up = step >= Math.abs(left) ? this._to : this._up + Math.sign(left) * step;
        if (this._up !== this._to) return;
        this._speed = 0;
        this._brought = this.carries();
    }

    private place(up: number): void {
        this.transform.setWorldPosition(this._bottom[0], this._bottom[1] + up, this._bottom[2]);
    }

    // ---- Where the player is ----

    /** The player's place from the middle of the platform's top. */
    private player(): [number, number, number] | null {
        const at = this._player?.transform.worldPosition;
        if (!at) return null;
        const [x, y, z] = this._bottom;
        return [at[0] - x, at[1] - (y + this._up + this.transform.localScale[1] / 2), at[2] - z];
    }

    private isWithin(x: number, z: number, more: number): boolean {
        const [wide, , deep] = this.transform.localScale;
        return Math.abs(x) < wide / 2 + more && Math.abs(z) < deep / 2 + more;
    }

    /** The player stands on it, or jumps on it. */
    private carries(): boolean {
        const p = this.player();
        return !!p && this.isWithin(p[0], p[2], 0) && p[1] > -0.2 && p[1] < 1.8;
    }

    /** The player is right under it. */
    private isOver(): boolean {
        const p = this.player();
        return !!p && this.isWithin(p[0], p[2], 0.35) && p[1] < -0.2 && p[1] > -2.6;
    }

    /** The player waits by its other end. */
    private isCalledTo(end: number): boolean {
        const p = this.player();
        if (!p || !this.callDistance) return false;
        return this.isWithin(p[0], p[2], this.callDistance) && Math.abs(this._up + p[1] - end) < 1;
    }
}
