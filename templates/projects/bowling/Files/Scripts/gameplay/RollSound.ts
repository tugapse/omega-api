import { AudioEmitterBehaviour, ClassMetadata, ClassType, range, ScriptBehaviour } from "omega-game-engine";
import { BALL } from "../rules/throwing";
import { Ball } from "./Ball";
import { Lane } from "./Lane";

/** The rumble of the ball: louder and higher as it goes faster, hollow in a gutter. */
export class RollSound extends ScriptBehaviour {
    static metadata: ClassMetadata = {
        name: "RollSound", type: ClassType.EntityBehaviour, path: "Bowling/Sound",
        description: "Follows the ball's speed with this entity's looping sound.",
    };

    @range(0, 1, 0.01)
    loudest = 0.9;
    /** The speed at which it is loudest. Metres per second. */
    @range(1, 20, 0.5)
    fullSpeed = 9;

    private _emitter!: AudioEmitterBehaviour;
    private _ball!: Ball;
    private _lane!: Lane;

    protected override onStart(): void {
        this._emitter = this.parent.getBehaviour(AudioEmitterBehaviour)!;
        this._emitter.volume = 0;
        this._ball = this.need(Ball);
        this._lane = this.need(Lane);
    }

    override update(): void {
        const [x, y, z] = this._ball.position;
        const rolling = this._ball.visible && Math.abs(y - BALL.radius + 0.045) < 0.055 && z > this._lane.deckEnd && z < 0.5;
        const speed = rolling ? this._ball.speed : 0;
        const hollow = Math.abs(x) > this._lane.halfWidth;
        this._emitter.volume = Math.min(1, speed / this.fullSpeed) * this.loudest;
        this._emitter.pitch = (hollow ? 1.5 : 0.7) + speed * 0.06;
    }
}
