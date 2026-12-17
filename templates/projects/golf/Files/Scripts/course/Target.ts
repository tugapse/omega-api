import { ClassMetadata, ClassType } from "omega-game-engine";
import { CourseMark } from "./CourseMark";

/** A target of the driving range, with a ring for each prize. */
export class Target extends CourseMark {
    static metadata: ClassMetadata = {
        name: "Target", type: ClassType.EntityBehaviour, path: "Golf/Course",
        description: "A target of the driving range: the nearer the ball, the more points.",
    };

    constructor() {
        super("Target");
    }
}
