import { ClassMetadata, ClassType, NumberRange } from "omega-game-engine";
import { GameBehaviour } from "../core/GameBehaviour";

/** The measures of the lane, in metres. The foul line is at z = 0 and the lane runs towards -Z. */
export class Lane extends GameBehaviour {
    static metadata: ClassMetadata = {
        name: "Lane", type: ClassType.EntityBehaviour, path: "Bowling",
        description: "The measures of the lane and how its oil makes the ball slide.",
    };

    halfWidth = 0.527;
    /** Where the pin deck ends and the pit begins. */
    deckEnd = -19.4;
    /** Where the first pin stands. */
    headPin = -18.29;
    /** Where the oil ends: from here on the ball grips and hooks. */
    oilEnd = -12.2;
    oilFriction = new NumberRange(0.008, 0, 0.3, 0.001);
    dryFriction = new NumberRange(0.12, 0, 0.3, 0.001);

    constructor() {
        super("Lane");
    }

    /** Sliding friction at `z`: oil, a metre of blend, then dry. */
    frictionAt(z: number): number {
        const t = Math.min(1, Math.max(0, this.oilEnd + 0.5 - z));
        return this.oilFriction.value + (this.dryFriction.value - this.oilFriction.value) * t;
    }

    /** Whether something is over the lane, not in a gutter or the pit. */
    covers(position: ArrayLike<number>): boolean {
        return Math.abs(position[0]) < this.halfWidth && position[2] < 0 && position[2] > this.deckEnd;
    }
}
