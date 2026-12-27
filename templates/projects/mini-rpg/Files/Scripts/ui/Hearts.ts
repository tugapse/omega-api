import { ClassMetadata, ClassType, Color, ScriptBehaviour, UiImage } from "omega-game-engine";
import { partsIn } from "../core/parts";

/** The hero's hearts: the images under this entity, from left to right. For more hearts, copy one of them. */
export class Hearts extends ScriptBehaviour {
    static metadata: ClassMetadata = {
        name: "Hearts", type: ClassType.EntityBehaviour, path: "Mini RPG/UI",
        description: "Shows how many hearts are left.",
    };

    full = new Color(1, 1, 1);
    lost = new Color(0.2, 0.13, 0.15);

    show(hearts: number, most: number): void {
        partsIn(this.parent, UiImage).forEach((image, i) => {
            image.parent.active = i < most;
            image.color = i < hearts ? this.full : this.lost;
        });
    }
}
