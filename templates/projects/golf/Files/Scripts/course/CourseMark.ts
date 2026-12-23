import { ScriptBehaviour } from "omega-game-engine";
import { Spot } from "../rules/surfaces";

/** Something that marks a spot of the course: drag it in the editor to move that spot. */
export abstract class CourseMark extends ScriptBehaviour {
    get spot(): Spot {
        const [x, , z] = this.transform.worldPosition;
        return { x, z };
    }
}
