import { ClassMetadata, ClassType, Color, entity, header, SceneEntity, ScriptBehaviour, UiPanel } from "omega-game-engine";
import { Race } from "../rules/Race";
import { partsIn } from "../core/parts";

/** The start lights: one more red lamp at a time, then all green. */
export class StartLights extends ScriptBehaviour {
    static metadata: ClassMetadata = {
        name: "StartLights", type: ClassType.EntityBehaviour, path: "Drift/UI",
        description: "Lights the lamps before a race.",
    };

    @header("Lamps")
    /** The entity with a lamp for each red light. */
    @entity lamps: SceneEntity | null = null;
    off = new Color(0.165, 0.141, 0.22, 1);
    red = new Color(1, 0.176, 0.333, 1);
    green = new Color(0.149, 0.851, 0.749, 1);

    protected override onStart(): void {
        this.clear();
    }

    clear(): void {
        this.lamps!.active = false;
    }

    refresh(race: Race): void {
        const { red, green } = race.lights;
        this.lamps!.active = race.isHeld || green;
        partsIn(this.lamps!, UiPanel).forEach((lamp, i) => { lamp.color = green ? this.green : i < red ? this.red : this.off; });
    }
}
