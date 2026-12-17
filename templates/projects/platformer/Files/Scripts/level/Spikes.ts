import { ClassMetadata, ClassType } from "omega-game-engine";
import { Actor } from "./Actor";

/** One metre of spikes. The entity is at the middle of its foot. */
export class Spikes extends Actor {
    static metadata: ClassMetadata = {
        name: "Spikes", type: ClassType.EntityBehaviour, path: "Platformer/Level",
        description: "One metre of spikes, which hurt the hero.",
    };

    override readonly _order = 2;

    constructor() {
        super("Spikes");
    }

    override reset(fresh: boolean): void {
        super.reset(fresh);
        this.level._grid.set(Math.floor(this._home.x), Math.round(this._home.y), "spikes");
    }
}
