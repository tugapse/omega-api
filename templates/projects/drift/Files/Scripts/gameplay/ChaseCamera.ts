import { Camera, ClassMetadata, ClassType, header, range, tooltip, unit } from "omega-game-engine";
import { Ease } from "../core/Ease";
import { GameBehaviour } from "../core/GameBehaviour";
import { PlayerRun } from "./PlayerRun";
import { RaceField } from "./RaceField";

/**
 * Follows the first car from behind. Only its direction is smoothed: it
 * swings round after the car's nose, and the camera stays at a set distance
 * behind it, so the car never jumps on the screen.
 */
export class ChaseCamera extends GameBehaviour {
    static metadata: ClassMetadata = {
        name: "ChaseCamera", type: ClassType.EntityBehaviour, path: "Drift",
        description: "Makes this camera follow the player's car.",
    };

    @header("Place")
    @tooltip("How far behind the car the camera stays.")
    @unit("m") @range(2, 20, 0.1)
    distance = 7.5;

    @unit("m") @range(0.5, 12, 0.1)
    height = 3.2;

    @tooltip("How far ahead of the car it looks.")
    @unit("m") @range(0, 30, 0.5)
    lookAhead = 5;

    @header("Smoothing")
    @tooltip("How quickly the camera swings round after the car's nose. Lower is lazier, and shows more of a slide.")
    @unit("1/s") @range(0.5, 20, 0.5)
    swing = 3;

    @header("Lens")
    @tooltip("The field of view standing still.")
    @unit("°") @range(30, 100, 1)
    view = 58;

    @tooltip("The field of view at top speed.")
    @unit("°") @range(30, 120, 1)
    fastView = 68;

    @tooltip("What the turbo adds to the field of view.")
    @unit("°") @range(0, 30, 1)
    turboView = 8;

    /** The direction the camera looks along (rad, as the car's heading). */
    private _direction = 0;
    /** How hard the last knock shook it (m/s). */
    private _shake = 0;

    constructor() {
        super("ChaseCamera");
    }

    protected override onStart(): void {
        const field = this.need(RaceField);
        this.own(field.onGrid.on(() => this.snapBehind()));
        // After the cars have moved, never a frame behind them.
        this.own(field.onShown.on((dt) => this.follow(dt)));
        this.own(this.need(PlayerRun).onHit.on((speed) => { this._shake = Math.max(this._shake, speed); }));
    }

    /** Straight behind the car, at once. */
    private snapBehind(): void {
        const car = this.need(RaceField).player?.car;
        if (!car) return;
        this._direction = car.state.heading;
        this.follow(0);
    }

    private follow(dt: number): void {
        const car = this.need(RaceField).player?.car;
        if (!car) return;
        const spot = car.shown;
        const turn = Math.atan2(Math.sin(spot.heading - this._direction), Math.cos(spot.heading - this._direction));
        this._direction += turn * Ease.follow(this.swing, dt);
        const cos = Math.cos(this._direction), sin = Math.sin(this._direction);
        this._shake = Math.max(0, this._shake - dt * 30);
        const shake = (Math.random() - 0.5) * this._shake * 0.01;
        this.transform.setLocalPosition(spot.x - cos * this.distance, this.height + shake, -(spot.y - sin * this.distance));
        this.transform.lookAt([spot.x + cos * this.lookAhead, 0.8, -(spot.y + sin * this.lookAhead)]);
        this.widen(car.state.speed / car.state.spec.topSpeed, car.state.boost > 0, dt);
    }

    /** A wider view at speed, and wider still with the turbo. */
    private widen(speed: number, turbo: boolean, dt: number): void {
        const camera = this.parent as Camera;
        const share = Math.min(1, speed);
        const wanted = Ease.lerp(this.view, this.fastView, share * share) + (turbo ? this.turboView : 0);
        camera.fieldOfView = Ease.lerp(camera.fieldOfView, wanted, Ease.follow(2, dt));
        camera.updateProjectionMatrix();
    }
}
