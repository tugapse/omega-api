import { ClassMetadata, ClassType } from "omega-game-engine";
import { CourseMark } from "./CourseMark";

/** The cup, with its flag. The pole comes out for short putts. */
export class Flag extends CourseMark {
    static metadata: ClassMetadata = {
        name: "Flag", type: ClassType.EntityBehaviour, path: "Golf/Course",
        description: "The cup of the hole and its flag.",
    };

    /** The entity with the pole and the cloth. */
    poleName = "Pole";

    constructor() {
        super("Flag");
    }

    set poleIn(visible: boolean) {
        const pole = this.part(this.poleName);
        if (pole && pole.show !== visible) this.setShown(visible, pole);
    }
}
