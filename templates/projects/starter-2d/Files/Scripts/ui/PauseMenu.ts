import { ClassMetadata, ClassType, entity, header, SceneEntity, UiButton } from "omega-game-engine";
import { Level } from "../level/Level";
import { part } from "./parts";
import { Screen } from "./Screen";

/** The screen shown while the level is paused. */
export class PauseMenu extends Screen {
    static metadata: ClassMetadata = {
        name: "PauseMenu", type: ClassType.EntityBehaviour, path: "Starter/UI",
        description: "The screen shown while the level is paused.",
    };

    @header("Buttons")
    @entity(UiButton) resume: SceneEntity | null = null;
    @entity(UiButton) restart: SceneEntity | null = null;

    protected override onStart(): void {
        super.onStart();
        const level = this.need(Level);
        this.own(level.onStage.on((stage) => { this.visible = stage === "pause"; }));
        this.own(part(this.resume, UiButton).onClick.subscribe(() => level.togglePause()));
        this.own(part(this.restart, UiButton).onClick.subscribe(() => level.restart()));
    }
}
