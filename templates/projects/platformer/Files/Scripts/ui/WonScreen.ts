import { ClassMetadata, ClassType, entity, header, SceneEntity, UiButton, UiText } from "omega-game-engine";
import { LevelGame } from "../flow/LevelGame";
import { Score } from "../hero/Score";
import { GoalFlag } from "../level/GoalFlag";
import { diamonds } from "./diamonds";
import { part } from "./parts";
import { Screen } from "./Screen";

/** The screen at the end of a level: the points, the big coins and the way on. */
export class WonScreen extends Screen {
    static metadata: ClassMetadata = {
        name: "WonScreen", type: ClassType.EntityBehaviour, path: "Platformer/UI",
        description: "The screen shown when the hero gets to the flag.",
    };

    @header("Texts")
    @entity(UiText) heading: SceneEntity | null = null;
    @entity(UiText) points: SceneEntity | null = null;
    @entity(UiText) bigCoins: SceneEntity | null = null;
    @entity(UiText) flagPoints: SceneEntity | null = null;

    /** The heading after the last level. */
    lastHeading = "The end!";

    @header("Buttons")
    @entity(UiButton) next: SceneEntity | null = null;
    @entity(UiButton) restart: SceneEntity | null = null;
    @entity(UiButton) map: SceneEntity | null = null;

    protected override onStart(): void {
        super.onStart();
        const game = this.need(LevelGame);
        this.own(game._changed.on((stage) => {
            if (stage === "done") this.fill(game);
            this.visible = stage === "done";
        }));
        this.own(part(this.next, UiButton).onClick.subscribe(() => game.openNext()));
        this.own(part(this.restart, UiButton).onClick.subscribe(() => game.begin(true)));
        this.own(part(this.map, UiButton).onClick.subscribe(() => game.openMap()));
    }

    private fill(game: LevelGame): void {
        const score = this.need(Score);
        part(this.points, UiText).text = `${score._points} points`;
        part(this.bigCoins, UiText).text = diamonds(score._big);
        part(this.flagPoints, UiText).text = `Flag: +${this.find(GoalFlag)?._points ?? 0}`;
        if (game.next) return;
        part(this.heading, UiText).text = this.lastHeading;
        this.next!.active = false;
        this.firstButton = this.map;
    }
}
