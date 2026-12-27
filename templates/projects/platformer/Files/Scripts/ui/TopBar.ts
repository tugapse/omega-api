import { ClassMetadata, ClassType, Color, entity, header, SceneEntity, ScriptBehaviour, tooltip, UiText, unit } from "omega-game-engine";
import { LevelGame } from "../flow/LevelGame";
import { Score } from "../hero/Score";
import { levelTitle } from "../rules/progress";
import { diamonds } from "./diamonds";
import { part } from "./parts";

/** The numbers at the top: level, lives, coins, big coins, points and time. */
export class TopBar extends ScriptBehaviour {
    static metadata: ClassMetadata = {
        name: "TopBar", type: ClassType.EntityBehaviour, path: "Platformer/UI",
        description: "Writes the lives, the coins, the points and the time.",
    };

    @header("Texts")
    @entity(UiText) level: SceneEntity | null = null;
    @entity(UiText) lives: SceneEntity | null = null;
    @entity(UiText) coins: SceneEntity | null = null;
    @entity(UiText) bigCoins: SceneEntity | null = null;
    @entity(UiText) points: SceneEntity | null = null;
    @entity(UiText) time: SceneEntity | null = null;

    @header("Little time left")
    @tooltip("Under this time the clock changes colour.")
    @unit("s")
    hurryBelow = 60;
    hurryColor = new Color(1, 0.243, 0.647, 1);

    private _timeColor!: Color;

    protected override onStart(): void {
        this._timeColor = part(this.time, UiText).color;
        const { number, title } = levelTitle(this.need(LevelGame).sceneName);
        part(this.level, UiText).text = `${number} ${title}`.trim();
    }

    override update(): void {
        const score = this.need(Score), seconds = Math.ceil(score.secondsLeft);
        part(this.lives, UiText).text = `♥ ${score.lives}`;
        part(this.coins, UiText).text = `● ${score._coins}`;
        part(this.bigCoins, UiText).text = diamonds(score._big);
        part(this.points, UiText).text = String(score._points).padStart(6, "0");

        const time = part(this.time, UiText);
        time.text = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
        time.color = seconds < this.hurryBelow ? this.hurryColor : this._timeColor;
    }
}
