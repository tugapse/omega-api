import { ClassMetadata, ClassType } from "omega-game-engine";
import { GameBehaviour } from "../core/GameBehaviour";
import { Level } from "../level/Level";
import { Hero } from "./Hero";
import { Spark } from "./Spark";

/** Shoots the sparks of the scene: as many at once as there are. */
export class SparkShooter extends GameBehaviour {
    static metadata: ClassMetadata = {
        name: "SparkShooter", type: ClassType.EntityBehaviour, path: "Platformer/Hero",
        description: "Shoots the Spark entities of the scene: as many at once as there are.",
    };

    constructor() {
        super("SparkShooter");
    }

    shoot(): void {
        const level = this.need(Level), { body, facing } = this.need(Hero)._motion;
        const spark = level.actors(Spark).find((s) => s.free);
        if (!spark) return;
        const y = body.y + body.h * 0.45;
        spark.shoot(body.x + facing * body.w / 2, y, facing);
        level.announce("shoot", body.x, y);
    }
}
