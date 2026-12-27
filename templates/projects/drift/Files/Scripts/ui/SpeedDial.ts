import { ClassMetadata, ClassType, Color, entity, header, SceneEntity, ScriptBehaviour, UiProgress, UiText } from "omega-game-engine";
import { CarState } from "../rules/CarState";
import { part } from "../core/parts";

/** The speedometer: km/h, a bar, and the gear (D, N or R). */
export class SpeedDial extends ScriptBehaviour {
    static metadata: ClassMetadata = {
        name: "SpeedDial", type: ClassType.EntityBehaviour, path: "Drift/UI",
        description: "Shows the speed and the gear of the car.",
    };

    @header("Parts")
    @entity(UiText) speed: SceneEntity | null = null;
    @entity(UiText) gear: SceneEntity | null = null;
    @entity(UiProgress) bar: SceneEntity | null = null;

    @header("Colours of the bar")
    slow = new Color(0.149, 0.851, 0.749, 1);
    fast = new Color(1, 0.824, 0.247, 1);
    fastest = new Color(1, 0.243, 0.647, 1);

    set visible(visible: boolean) {
        this.parent.active = visible;
    }

    refresh(car: CarState): void {
        const kmh = Math.round(car.speed * 3.6), share = Math.min(1, car.speed / car.spec.topSpeed);
        part(this.speed, UiText).text = String(kmh);
        part(this.gear, UiText).text = car.reversing ? "R" : kmh < 2 && car.forwardSpeed < 0.5 ? "N" : "D";
        const bar = part(this.bar, UiProgress);
        bar.value = share;
        bar.fillColor = share > 0.85 ? this.fastest : share > 0.5 ? this.fast : this.slow;
    }
}
