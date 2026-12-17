import { ClassMetadata, ClassType } from "omega-game-engine";
import { kingBlob } from "../rules/bosses/kingBlob";
import { Boss } from "./Boss";

/** The boss of the meadow: a blob with a crown, which leaps at the hero. */
export class KingBlob extends Boss {
    static metadata: ClassMetadata = {
        name: "KingBlob", type: ClassType.EntityBehaviour, path: "Platformer/Bosses",
        description: "Walks at the hero, crouches and leaps. Three stomps beat it.",
    };

    protected readonly _pattern = kingBlob;

    constructor() {
        super("KingBlob");
        this.title = "King Blob";
    }

    protected override get squash(): number {
        const { mood, time } = this._state;
        if (mood === "crouch") return 0.82;
        if (mood === "leap") return 1.12;
        return mood === "walk" ? 1 + Math.sin(time * 9) * 0.05 : 1;
    }
}
