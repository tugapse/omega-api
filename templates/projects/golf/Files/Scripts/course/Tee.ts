import { ClassMetadata, ClassType, range, tooltip, unit } from "omega-game-engine";
import { CourseMark } from "./CourseMark";

/** Where a hole starts. The driver can only be used from here. */
export class Tee extends CourseMark {
    static metadata: ClassMetadata = {
        name: "Tee", type: ClassType.EntityBehaviour, path: "Golf/Course",
        description: "Where the hole starts.",
    };

    @tooltip("How far around it counts as the tee.")
    @unit("m") @range(1, 10, 0.5)
    size = 4.5;

    contains(x: number, z: number): boolean {
        const { spot } = this;
        return Math.abs(x - spot.x) < this.size && Math.abs(z - spot.z) < this.size;
    }
}
