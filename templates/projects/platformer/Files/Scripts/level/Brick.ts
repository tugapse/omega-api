import { ClassMetadata, ClassType } from "omega-game-engine";
import type { Hero } from "../hero/Hero";
import { POINTS } from "../rules/points";
import { HitBlock } from "./HitBlock";

/** A brick: big Bit breaks it, small Bit only makes it hop. */
export class Brick extends HitBlock {
    static metadata: ClassMetadata = {
        name: "Brick", type: ClassType.EntityBehaviour, path: "Platformer/Level",
        description: "A brick that breaks when the hero hits it while big.",
    };

    constructor() {
        super("Brick");
    }

    protected onHit(hero: Hero): void {
        if (!hero._power.isBig) return;
        this._present = false;
        this.level._grid.set(this.column, this.row, "empty");
        hero._score.add(POINTS.brick);
        this.level.announce("break", this._home.x, this._home.y);
    }
}
