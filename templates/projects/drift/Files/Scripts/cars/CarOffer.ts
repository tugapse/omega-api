import { ClassMetadata, ClassType, Color, NumberRange } from "omega-game-engine";
import { GameBehaviour } from "../core/GameBehaviour";

/** A car in the garage, for the menu. Add an entity with one to offer another car. */
export class CarOffer extends GameBehaviour {
    static metadata: ClassMetadata = {
        name: "CarOffer", type: ClassType.EntityBehaviour, path: "Drift/Cars",
        description: "Offers a car in the menu.",
    };

    title = "Car";
    about = "";
    /** The medals it takes to open it. */
    medals = new NumberRange(0, 0, 60, 1);
    paint = new Color(1, 1, 1, 1);
    carPrefab = "";
    /** The order in the menu. */
    order = new NumberRange(1, 1, 20, 1);

    constructor() {
        super("CarOffer");
    }
}
