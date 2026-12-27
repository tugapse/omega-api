import { ClassMetadata, ClassType, entity, header, SceneEntity, UiButton, UiText } from "omega-game-engine";
import { LevelGame } from "../flow/LevelGame";
import { Score } from "../hero/Score";
import { part } from "./parts";
import { Screen } from "./Screen";

/** The screen shown when there are no lives left. */
export class LostScreen extends Screen {
    static metadata: ClassMetadata = {
        name: "LostScreen", type: ClassType.EntityBehaviour, path: "Platformer/UI",
        description: "The screen shown when there are no lives left.",
    };

    @header("Parts")
    @entity(UiText) points: SceneEntity | null = null;
    @entity(UiButton) restart: SceneEntity | null = null;
    @entity(UiButton) map: SceneEntity | null = null;

    protected override onStart(): void {
        super.onStart();
        const game = this.need(LevelGame);
        this.own(game._changed.on((stage) => {
            part(this.points, UiText).text = `${this.need(Score)._points} points`;
            this.visible = stage === "over";
        }));
        this.own(part(this.restart, UiButton).onClick.subscribe(() => game.begin(true)));
        this.own(part(this.map, UiButton).onClick.subscribe(() => game.openMap()));
    }
}
