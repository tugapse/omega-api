import { ClassMetadata, ClassType, Color, ScriptBehaviour, UiPanel } from "omega-game-engine";
import { partsIn } from "../core/parts";

/** The ten pins as seen from the foul line. The dots under this entity are the pins 1 to 10, in that order. */
export class PinDiagram extends ScriptBehaviour {
    static metadata: ClassMetadata = {
        name: "PinDiagram", type: ClassType.EntityBehaviour, path: "Bowling/UI",
        description: "Shows which pins are standing.",
    };

    standing = new Color(0.965, 0.945, 1);
    down = new Color(0.227, 0.204, 0.282);

    show(standing: boolean[]): void {
        partsIn(this.parent, UiPanel).forEach((dot, i) => { dot.color = standing[i] ? this.standing : this.down; });
    }
}
