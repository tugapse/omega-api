import { AudioEmitterBehaviour, ClassMetadata, ClassType, NumberRange } from "omega-game-engine";
import { GameBehaviour } from "../core/GameBehaviour";
import { BALL } from "../rules/throwing";
import { Ball } from "./Ball";
import { Lane } from "./Lane";

/** The rumble of the ball: louder and higher as it goes faster, hollow in a gutter. */
export class RollSound extends GameBehaviour {
    static metadata: ClassMetadata = {
        name: "RollSound", type: ClassType.EntityBehaviour, path: "Bowling/Sound",
        description: "Follows the ball's speed with this entity's looping sound.",
    };

    loudest = new NumberRange(0.9, 0, 1, 0.01);
    /** The speed at which it is loudest. Metres per second. */
    fullSpeed = new NumberRange(9, 1, 20, 0.5);

    private _emitter!: AudioEmitterBehaviour;
    private _ball!: Ball;
    private _lane!: Lane;

    constructor() {
        super("RollSound");
    }

    protected override onStart(): void {
        this._emitter = this.parent.getBehaviour(AudioEmitterBehaviour)!;
        this._emitter.volume = 0;
        this._ball = this.need(Ball);
        this._lane = this.need(Lane);
    }

    protected override onUpdate(): void {
        const [x, y, z] = this._ball.position;
        const rolling = this._ball.visible && Math.abs(y - BALL.radius + 0.045) < 0.055 && z > this._lane.deckEnd && z < 0.5;
        const speed = rolling ? this._ball.speed : 0;
        const hollow = Math.abs(x) > this._lane.halfWidth;
        this._emitter.volume = Math.min(1, speed / this.fullSpeed.value) * this.loudest.value;
        this._emitter.pitch = (hollow ? 1.5 : 0.7) + speed * 0.06;
    }
}
