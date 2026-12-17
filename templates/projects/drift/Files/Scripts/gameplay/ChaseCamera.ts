import { Camera, ClassMetadata, ClassType, NumberRange } from "omega-game-engine";
import { Ease } from "../core/Ease";
import { GameBehaviour } from "../core/GameBehaviour";
import { speedOf } from "../rules/car";
import { chaseDirection, wrap } from "../rules/chase";
import { PlayerRun } from "./PlayerRun";
import { RaceField } from "./RaceField";

/** Follows the first car from behind. In a slide it looks more where the car goes than where it points. */
export class ChaseCamera extends GameBehaviour {
    static metadata: ClassMetadata = {
        name: "ChaseCamera", type: ClassType.EntityBehaviour, path: "Drift",
        description: "Makes this camera follow the player's car.",
    };

    /** Metres behind the car, over the road, and ahead of the car where it looks. */
    back = new NumberRange(7.5, 2, 20, 0.1);
    up = new NumberRange(3.4, 0.5, 12, 0.1);
    ahead = new NumberRange(5, 0, 30, 0.5);
    /** 0 looks along the nose of the car, 1 along its motion. */
    motion = new NumberRange(0.55, 0, 1, 0.05);
    /** How fast it swings round after the car. */
    swing = new NumberRange(4, 0.5, 20, 0.5);
    /** The field of view standing still and at top speed, and what the turbo adds. Degrees. */
    view = new NumberRange(58, 30, 100, 1);
    fastView = new NumberRange(70, 30, 120, 1);
    turboView = new NumberRange(8, 0, 30, 1);

    private _direction = 0;
    private _x = 0;
    private _y = 0;
    private _shake = 0;

    constructor() {
        super("ChaseCamera");
    }

    protected override onStart(): void {
        this.own(this.need(RaceField).onGrid.on(() => this.jump()));
        this.own(this.need(PlayerRun).onHit.on((speed) => { this._shake = Math.max(this._shake, speed); }));
    }

    /** Straight behind the car. */
    private jump(): void {
        const { x, y, heading } = this.need(RaceField).player!.car.state;
        this._direction = heading;
        this._x = x - Math.cos(heading) * this.back.value;
        this._y = y - Math.sin(heading) * this.back.value;
    }

    protected override onUpdate(dt: number): void {
        const car = this.need(RaceField).player?.car.state;
        if (!car) return;
        this._direction += wrap(chaseDirection(car, this.motion.value) - this._direction) * Ease.follow(this.swing.value, dt);
        const cos = Math.cos(this._direction), sin = Math.sin(this._direction), catchUp = Ease.follow(10, dt);
        this._x = Ease.lerp(this._x, car.x - cos * this.back.value, catchUp);
        this._y = Ease.lerp(this._y, car.y - sin * this.back.value, catchUp);
        this._shake = Math.max(0, this._shake - dt * 30);
        this.transform.setLocalPosition(this._x, this.up.value + (Math.random() - 0.5) * this._shake * 0.01, -this._y);
        this.transform.lookAt([car.x + cos * this.ahead.value, 0.8, -(car.y + sin * this.ahead.value)]);
        this.widen(Math.min(1, speedOf(car) / car.spec.top), car.boost > 0, dt);
    }

    private widen(speed: number, turbo: boolean, dt: number): void {
        const camera = this.parent as Camera, wanted = Ease.lerp(this.view.value, this.fastView.value, speed * speed) + (turbo ? this.turboView.value : 0);
        camera.fieldOfView = Ease.lerp(camera.fieldOfView, wanted, Ease.follow(2, dt));
        camera.updateProjectionMatrix();
    }
}
