import { ClassMetadata, ClassType } from "omega-game-engine";
import { Hero } from "../hero/Hero";
import { Item } from "./Item";

/** A battery: it slides away, and makes the hero big. */
export class Battery extends Item {
    static metadata: ClassMetadata = {
        name: "Battery", type: ClassType.EntityBehaviour, path: "Platformer/Items",
        description: "Makes the hero big.",
    };

    constructor() {
        super("Battery");
        this.speed.value = 3;
    }

    protected give(hero: Hero): void {
        hero._power.takeBattery();
    }
}
