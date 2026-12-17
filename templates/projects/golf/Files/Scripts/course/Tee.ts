import { ClassMetadata, ClassType, NumberRange } from "omega-game-engine";
import { CourseMark } from "./CourseMark";

/** Where a hole starts. The driver can only be used from here. */
export class Tee extends CourseMark {
    static metadata: ClassMetadata = {
        name: "Tee", type: ClassType.EntityBehaviour, path: "Golf/Course",
        description: "Where the hole starts.",
    };

    /** Metres around it that count as the tee. */
    size = new NumberRange(4.5, 1, 10, 0.5);

    constructor() {
        super("Tee");
    }

    contains(x: number, z: number): boolean {
        const { spot } = this;
        return Math.abs(x - spot.x) < this.size.value && Math.abs(z - spot.z) < this.size.value;
    }
}
