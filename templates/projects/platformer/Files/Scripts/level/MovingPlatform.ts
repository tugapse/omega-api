import { ClassMetadata, ClassType, NumberRange } from "omega-game-engine";
import { movePlatform, travelAt } from "../rules/platformMotion";
import { Platform } from "./Platform";

/** A platform that travels back and forth. It starts where it stands in the scene. */
export class MovingPlatform extends Platform {
    static metadata: ClassMetadata = {
        name: "MovingPlatform", type: ClassType.EntityBehaviour, path: "Platformer/Level",
        description: "Travels from where it stands by `back` to `ahead` metres, across or up and down.",
    };

    /** Up and down instead of across. */
    upright = false;
    /** How far it goes left of (or under) where it stands, and right of (or over) it. */
    back = 0;
    ahead = 4;
    speed = new NumberRange(2.4, 0.2, 8, 0.1);

    constructor() {
        super("MovingPlatform");
    }

    override step(_dt: number): void {
        const length = this.back + this.ahead;
        const start = length > 0 ? this.back / length : 0;
        const along = travelAt(this.level.elapsed, start, length, this.speed.value) * length - this.back;
        movePlatform(this._state, this._home.x + (this.upright ? 0 : along), this._home.y + (this.upright ? along : 0));
    }
}
