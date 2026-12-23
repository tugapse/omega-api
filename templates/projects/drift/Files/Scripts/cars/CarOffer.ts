import { ClassMetadata, ClassType, Color, header, min, prefab, ScriptBehaviour, tooltip } from "omega-game-engine";

/** A car in the garage, for the menu. Add an entity with one to offer another car. */
export class CarOffer extends ScriptBehaviour {
    static metadata: ClassMetadata = {
        name: "CarOffer", type: ClassType.EntityBehaviour, path: "Drift/Cars",
        description: "Offers a car in the menu.",
    };

    @header("In the menu")
    title = "Car";

    @tooltip("A line under its name.")
    about = "";

    @tooltip("Where it goes in the list: lower first.")
    @min(1)
    order = 1;

    paint = new Color(1, 1, 1, 1);

    @header("The car")
    @tooltip("The prefab of the car that races.")
    @prefab
    carPrefab = "";

    @tooltip("The medals it takes to open it.")
    @min(0)
    medals = 0;

}
