import { ClassMetadata, ClassType, entity, header, SceneEntity, UiButton } from "omega-game-engine";
import { BowlingGame } from "../gameplay/BowlingGame";
import { part } from "../core/parts";
import { Screen } from "./Screen";

/** The pause: go on, start again, or change the sounds. */
export class PauseMenu extends Screen {
    static metadata: ClassMetadata = {
        name: "PauseMenu", type: ClassType.EntityBehaviour, path: "Bowling/UI",
        description: "The screen shown while the match is paused.",
    };

    @header("Buttons")
    @entity(UiButton) resume: SceneEntity | null = null;
    @entity(UiButton) restart: SceneEntity | null = null;
    @entity(UiButton) menu: SceneEntity | null = null;

    protected override onStart(): void {
        super.onStart();
        const game = this.need(BowlingGame);
        this.own(game.onPaused.on((paused) => { this.visible = paused; }));
        this.own(part(this.resume, UiButton).onClick.subscribe(() => game.setPaused(false)));
        this.own(part(this.restart, UiButton).onClick.subscribe(() => game.startMatch()));
        this.own(part(this.menu, UiButton).onClick.subscribe(() => game.openMenu()));
    }
}
