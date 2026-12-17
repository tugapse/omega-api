import { ClassMetadata, ClassType } from "omega-game-engine";
import { Hero } from "../hero/Hero";
import { Item } from "./Item";

/** A thruster: the hero shoots sparks with the run button. It stays where it came out. */
export class Thruster extends Item {
    static metadata: ClassMetadata = {
        name: "Thruster", type: ClassType.EntityBehaviour, path: "Platformer/Items",
        description: "Lets the hero shoot sparks.",
    };

    constructor() {
        super("Thruster");
    }

    protected give(hero: Hero): void {
        hero._power.takeThruster();
    }

    override refresh(dt: number): void {
        super.refresh(dt);
        this.part("Flame")?.transform.setLocalScale(1, 1 + 0.3 * Math.sin(this._time * 40), 1);
    }
}
