import { ClassMetadata, ClassType, entity, header, SceneEntity, UiButton } from "omega-game-engine";
import { RaceGame } from "../gameplay/RaceGame";
import { part } from "../core/parts";
import { Screen } from "./Screen";

/** The pause: how to drive, and the switches for the sounds. */
export class PauseMenu extends Screen {
    static metadata: ClassMetadata = {
        name: "PauseMenu", type: ClassType.EntityBehaviour, path: "Drift/UI",
        description: "The screen shown while the race is paused.",
    };

    @header("Buttons")
    @entity(UiButton) resume: SceneEntity | null = null;
    @entity(UiButton) restart: SceneEntity | null = null;
    @entity(UiButton) menu: SceneEntity | null = null;

    protected override onStart(): void {
        super.onStart();
        const game = this.need(RaceGame);
        this.own(game.onStage.on((stage) => { this.visible = stage === "pause"; }));
        this.own(part(this.resume, UiButton).onClick.subscribe(() => game.resume()));
        this.own(part(this.restart, UiButton).onClick.subscribe(() => game.restart()));
        this.own(part(this.menu, UiButton).onClick.subscribe(() => void game.showMenu()));
    }
}
