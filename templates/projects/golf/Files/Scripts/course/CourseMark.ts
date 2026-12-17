import { GameBehaviour } from "../core/GameBehaviour";
import { Spot } from "../rules/surfaces";

/** Something that marks a spot of the course: drag it in the editor to move that spot. */
export abstract class CourseMark extends GameBehaviour {
    get spot(): Spot {
        const [x, , z] = this.transform.worldPosition;
        return { x, z };
    }
}
