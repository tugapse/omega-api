import { ClassMetadata, ClassType } from "omega-game-engine";
import { Obstacle } from "./Obstacle";

/** A striped bar that slides from one side of the lane to the other. */
export class SlidingBar extends Obstacle {
    static override metadata: ClassMetadata = {
        name: "SlidingBar", type: ClassType.EntityBehaviour, path: "Bowling/Obstacles",
        description: "A bar that slides across the lane and back.",
    };

    constructor() {
        super("SlidingBar");
    }

    override moveTo(clock: number): void {
        if (this._spec?.kind !== "slider") return;
        const { range, period, phase, z } = this._spec;
        this.transform.setLocalPosition(range * Math.sin(2 * Math.PI * clock / period + phase), this.height, z);
    }
}
