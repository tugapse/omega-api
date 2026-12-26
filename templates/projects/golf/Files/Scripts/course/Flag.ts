import { ClassMetadata, ClassType, tooltip } from "omega-game-engine";
import { CourseMark } from "./CourseMark";

/** The cup, with its flag. The pole comes out for short putts. */
export class Flag extends CourseMark {
    static metadata: ClassMetadata = {
        name: "Flag", type: ClassType.EntityBehaviour, path: "Golf/Course",
        description: "The cup of the hole and its flag.",
    };

    @tooltip("The entity with the pole and the cloth, inside this one.")
    poleName = "Pole";

    set poleIn(visible: boolean) {
        const pole = this.parent.findChild(this.poleName);
        if (pole && pole.show !== visible) pole.setShown(visible);
    }
}
