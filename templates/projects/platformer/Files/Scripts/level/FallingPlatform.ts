import { ClassMetadata, ClassType, NumberRange } from "omega-game-engine";
import { movePlatform } from "../rules/platformMotion";
import { Platform } from "./Platform";

const GRAVITY = 28;

/** A platform that shakes when stood on, and then falls. */
export class FallingPlatform extends Platform {
    static metadata: ClassMetadata = {
        name: "FallingPlatform", type: ClassType.EntityBehaviour, path: "Platformer/Level",
        description: "Falls a moment after the hero stands on it.",
    };

    /** Seconds it shakes before it falls. */
    delay = new NumberRange(0.45, 0, 3, 0.05);
    private _mood: "still" | "shake" | "fall" = "still";
    private _time = 0;
    private _speed = 0;

    constructor() {
        super("FallingPlatform");
    }

    override reset(fresh: boolean): void {
        super.reset(fresh);
        this._mood = "still";
        this._time = this._speed = 0;
    }

    override stoodOn(): void {
        if (this._mood !== "still") return;
        this._mood = "shake";
        this._time = 0;
        this.level.announce("crumble", this._state.x + this.width / 2, this._state.top);
    }

    override step(dt: number): void {
        this._time += dt;
        if (this._mood === "shake" && this._time >= this.delay.value) this._mood = "fall";
        if (this._mood === "fall") this._speed += GRAVITY * dt;
        movePlatform(this._state, this._state.x, this._state.top - this._speed * dt);
        if (this._state.top < -4) this._state.solid = this._present = false;
    }

    override refresh(_dt: number): void {
        const shake = this._mood === "shake" ? Math.sin(this._time * 70) * 0.06 : 0;
        this.place(this._state.x + shake, this._state.top);
    }
}
