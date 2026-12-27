import { ClassMetadata, ClassType, range, ScriptBehaviour, tooltip, unit } from "omega-game-engine";
import { Level } from "./Level";

/**
 * Goes from where it is to another place and back, and carries the player.
 * It needs a kinematic Rigid Body and a box Collider.
 */
export class MovingPlatform extends ScriptBehaviour {
    static metadata: ClassMetadata = {
        name: "MovingPlatform", type: ClassType.EntityBehaviour, path: "Starter/Level",
        description: "Goes to another place and back, and carries the player.",
    };

    @tooltip("How far it goes to the right. Less than 0 goes to the left.")
    @unit("m")
    across = 5;

    @tooltip("How far it goes up. Less than 0 goes down.")
    @unit("m")
    up = 0;

    @tooltip("The time to go there and back.")
    @range(1, 20)
    @unit("s")
    time = 5;

    private _start: [number, number] = [0, 0];
    private _clock = 0;
    private _velocity: [number, number] = [0, 0];

    /** How fast it goes now, for what stands on it. */
    get velocity(): readonly [number, number] {
        return this._velocity;
    }

    protected override onStart(): void {
        const [x, y] = this.transform.worldPosition;
        this._start = [x, y];
    }

    override update(dt: number): void {
        if (this.need(Level).stage === "pause") return;
        this._clock += dt;
        const turn = (2 * Math.PI) / this.time, angle = this._clock * turn;
        // Slow at both ends, fast in the middle.
        const share = (1 - Math.cos(angle)) / 2, rate = (Math.sin(angle) * turn) / 2;
        this._velocity = [this.across * rate, this.up * rate];
        this.transform.setWorldPosition(this._start[0] + this.across * share, this._start[1] + this.up * share, this.transform.worldPosition[2]);
    }
}
