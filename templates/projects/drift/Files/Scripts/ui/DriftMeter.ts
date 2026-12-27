import { ClassMetadata, ClassType, entity, header, SceneEntity, ScriptBehaviour, tooltip, UiText, unit } from "omega-game-engine";
import { CarState } from "../rules/CarState";
import { DriftScore } from "../rules/DriftScore";
import { part } from "../core/parts";

/** The points of the drift while it lasts, then what they came to. */
export class DriftMeter extends ScriptBehaviour {
    static metadata: ClassMetadata = {
        name: "DriftMeter", type: ClassType.EntityBehaviour, path: "Drift/UI",
        description: "Shows the points of the drift.",
    };

    @header("Parts")
    @entity box: SceneEntity | null = null;
    @entity(UiText) title: SceneEntity | null = null;
    @entity(UiText) points: SceneEntity | null = null;
    @entity(UiText) angle: SceneEntity | null = null;

    @tooltip("How long what a chain of drifts came to stays on the screen.")
    @unit("s")
    resultTime = 1.4;

    private _left = 0;

    protected override onStart(): void {
        this.clear();
    }

    /** Shows what became of a chain: "+1234" or "Lost!". */
    showResult(text: string): void {
        this._left = this.resultTime;
        this.write("Drift", text, "");
        this.box!.active = true;
    }

    clear(): void {
        this._left = 0;
        this.box!.active = false;
    }

    refresh(score: DriftScore, car: CarState, dt: number): void {
        this._left = Math.max(0, this._left - dt);
        this.box!.active = score.chain > 0 || this._left > 0;
        if (!score.chain) return;
        const degrees = Math.round((Math.abs(car.driftAngle) * 180) / Math.PI);
        const title = score.multiplier > 1 ? `Drift ×${score.multiplier}` : "Drift";
        this.write(title, String(score.pending), score.sliding ? `${degrees}°` : "");
    }

    private write(title: string, points: string, angle: string): void {
        part(this.title, UiText).text = title;
        part(this.points, UiText).text = points;
        part(this.angle, UiText).text = angle;
    }
}
