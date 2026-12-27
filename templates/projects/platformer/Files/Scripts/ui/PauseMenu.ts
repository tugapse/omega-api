import { ClassMetadata, ClassType, entity, header, SceneEntity, UiButton } from "omega-game-engine";
import { LevelGame } from "../flow/LevelGame";
import { part } from "./parts";
import { Screen } from "./Screen";

/** The screen shown while the level is paused. */
export class PauseMenu extends Screen {
    static metadata: ClassMetadata = {
        name: "PauseMenu", type: ClassType.EntityBehaviour, path: "Platformer/UI",
        description: "The screen shown while the level is paused.",
    };

    @header("Buttons")
    @entity(UiButton) resume: SceneEntity | null = null;
    @entity(UiButton) restart: SceneEntity | null = null;
    @entity(UiButton) map: SceneEntity | null = null;

    protected override onStart(): void {
        super.onStart();
        const game = this.need(LevelGame);
        this.own(game._changed.on((stage) => { this.visible = stage === "pause"; }));
        this.own(part(this.resume, UiButton).onClick.subscribe(() => game.resume()));
        this.own(part(this.restart, UiButton).onClick.subscribe(() => game.begin(true)));
        this.own(part(this.map, UiButton).onClick.subscribe(() => game.openMap()));
    }
}
