import { ClassMetadata, ClassType, NumberRange } from "omega-game-engine";
import { CourseMark } from "./CourseMark";

/** A good place to land on the way to the green. The points show the way round a bend, and the bounds follow them. */
export class FairwayPoint extends CourseMark {
    static metadata: ClassMetadata = {
        name: "FairwayPoint", type: ClassType.EntityBehaviour, path: "Golf/Course",
        description: "A good place to land on the way to the green.",
    };

    /** The order from the tee: 1 is the first. */
    order = new NumberRange(1, 1, 20, 1);

    constructor() {
        super("FairwayPoint");
    }
}
