import { ClassMetadata, ClassType } from "omega-game-engine";
import { geode } from "../rules/bosses/geode";
import { Boss } from "./Boss";

/** The boss of the caves: a golem that fires shards. */
export class Geode extends Boss {
    static metadata: ClassMetadata = {
        name: "Geode", type: ClassType.EntityBehaviour, path: "Platformer/Bosses",
        description: "Stops to fire shards: jump the low ones, stay under the high ones. Three stomps beat it.",
    };

    protected readonly _pattern = geode;

    constructor() {
        super("Geode");
        this.title = "Geode";
    }

    protected override get squash(): number {
        return this._state.mood === "aim" ? 0.82 : 1;
    }

    protected override get shotTurn(): number {
        return 600;
    }
}
