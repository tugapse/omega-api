import { ClassMetadata, ClassType } from "omega-game-engine";
import { CourseMark } from "./CourseMark";

/** Where a "nearest the flag" shot is played from, on a hole too long to reach from the tee. */
export class Approach extends CourseMark {
    static metadata: ClassMetadata = {
        name: "Approach", type: ClassType.EntityBehaviour, path: "Golf/Course",
        description: "Where the nearest-the-flag challenge starts on this hole.",
    };

    constructor() {
        super("Approach");
    }
}
