import { ClassMetadata, ClassType, entity, header, SceneEntity, ScriptBehaviour, tooltip, UiButton, unit } from "omega-game-engine";
import { DriveControls } from "../gameplay/DriveControls";
import { RaceGame } from "../gameplay/RaceGame";
import { CarInput } from "../rules/CarInput";
import { part } from "../core/parts";
import { SteerZone } from "./SteerZone";

/** The controls on a touch screen: steer by sliding on the left, brake and drift on the right. The car goes by itself. */
export class TouchPad extends ScriptBehaviour {
    static metadata: ClassMetadata = {
        name: "TouchPad", type: ClassType.EntityBehaviour, path: "Drift/UI",
        description: "Drives the car with the buttons of this canvas, on a touch screen.",
    };

    @header("Parts")
    @entity(SteerZone) steer: SceneEntity | null = null;
    @entity(UiButton) brake: SceneEntity | null = null;
    @entity(UiButton) drift: SceneEntity | null = null;

    @tooltip("How far a finger slides to turn the wheel all the way.")
    @unit("px")
    fullTurn = 70;

    /** Where the finger came down. */
    private _from: number | null = null;
    private _turn = 0;

    protected override onStart(): void {
        this.parent.show = false;
        // Only on a screen with fingers.
        if (!matchMedia("(pointer: coarse)").matches) return;
        this.own(part(this.steer, SteerZone)._onTouch.on((x) => this.slide(x)));
        this.own(this.need(RaceGame).onStage.on((stage) => {
            this.parent.show = stage === "race";
            this.slide(null);
        }));
    }

    /** Steering is how far the finger slid from where it came down. */
    private slide(x: number | null): void {
        this._from = x === null ? null : this._from ?? x;
        this._turn = x === null ? 0 : Math.max(-1, Math.min(1, (x - this._from!) / this.fullTurn));
    }

    override update(): void {
        const brake = part(this.brake, UiButton).pressed, drift = part(this.drift, UiButton).pressed;
        this.need(DriveControls)._touch = this.parent.show ? new CarInput(brake ? 0 : 1, brake ? 1 : 0, this._turn, drift) : null;
    }
}
