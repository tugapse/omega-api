import { ClassMetadata, ClassType, ScriptBehaviour } from "omega-game-engine";
import { RaceGame } from "../gameplay/RaceGame";

/** Covers the game while the cars come. The canvas is saved hidden: the eye in the scene tree shows it. */
export class LoadingScreen extends ScriptBehaviour {
    static metadata: ClassMetadata = {
        name: "LoadingScreen", type: ClassType.EntityBehaviour, path: "Drift/UI",
        description: "Shows this canvas while the race loads.",
    };

    protected override onStart(): void {
        this.parent.show = true;
        this.own(this.need(RaceGame).onStage.on((stage) => { this.parent.show = stage === "loading"; }));
    }
}
