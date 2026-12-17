import { ClassMetadata, ClassType } from "omega-game-engine";
import { Hero } from "../hero/Hero";
import { Item } from "./Item";

/** A star: it bounces away, and nothing hurts the hero for a while. */
export class Star extends Item {
    static metadata: ClassMetadata = {
        name: "Star", type: ClassType.EntityBehaviour, path: "Platformer/Items",
        description: "Nothing hurts the hero for a while.",
    };

    constructor() {
        super("Star");
        this.speed.value = 4;
        this.bounce.value = 13;
    }

    protected give(hero: Hero): void {
        hero._power.takeStar();
    }

    override refresh(dt: number): void {
        super.refresh(dt);
        this.transform.setLocalRotation(0, Math.sin(this._time * 4) * 25, 0);
    }
}
