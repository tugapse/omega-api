import { ClassMetadata, ClassType, Color, entity, header, SceneEntity, ScriptBehaviour, UiPanel, UiText } from "omega-game-engine";
import { GolfGame } from "../gameplay/GolfGame";
import { lieName, metres } from "../rules/outcome";
import { part } from "./parts";
import { formatScore } from "./scores";

/**
 * The top of the screen: the hole, whose turn it is, the strokes, the
 * distance, the lie and the wind. Each number is a text in a small box.
 */
export class HoleBar extends ScriptBehaviour {
    static metadata: ClassMetadata = {
        name: "HoleBar", type: ClassType.EntityBehaviour, path: "Golf/UI",
        description: "Fills in the numbers at the top of the screen.",
    };

    @header("Left")
    @entity(UiText) hole: SceneEntity | null = null;
    @entity(UiText) player: SceneEntity | null = null;
    @entity(UiText) par: SceneEntity | null = null;
    @entity(UiText) strokes: SceneEntity | null = null;
    @entity(UiText) total: SceneEntity | null = null;

    @header("Right")
    @entity(UiText) flag: SceneEntity | null = null;
    @entity(UiText) lie: SceneEntity | null = null;
    @entity(UiText) windArrow: SceneEntity | null = null;
    @entity(UiText) windSpeed: SceneEntity | null = null;

    set visible(visible: boolean) {
        this.parent.active = visible;
    }

    refresh(): void {
        const { match, round, player, strokes, metresLeft, target, parts } = this.need(GolfGame);
        const { hole, ball } = parts;
        const countsStrokes = match.scoring === "strokes";
        const turn = `${round.mode.turnName} ${match.turn + 1} of ${match.turns}`;
        this.show(this.hole, countsStrokes ? `${hole.number} · ${hole.title}` : turn);
        this.show(this.par, countsStrokes ? String(hole.par) : null);
        this.show(this.strokes, countsStrokes ? String(strokes) : null);
        this.show(this.total, player.scores.length ? formatScore(match, player, true) : null);
        this.show(this.flag, match.scoring === "points" ? null : metres(metresLeft));
        this.show(this.lie, lieName(target.field.ground.surface(ball.spot.x, ball.spot.z)));
        this.refreshPlayer();
        this.refreshWind();
    }

    /** Fills in a number, or hides its box when there is nothing to say. */
    private show(number: SceneEntity | null, text: string | null): void {
        HoleBar.boxOf(number!).active = text !== null;
        if (text !== null) part(number, UiText).text = text;
    }

    /** Whose turn it is, in their colour. Who plays alone knows. */
    private refreshPlayer(): void {
        const { match, player, parts } = this.need(GolfGame), [r, g, b] = parts.colors.of(match.current);
        this.show(this.player, match.players.length > 1 ? player.name : null);
        HoleBar.boxOf(this.player!).getBehaviour(UiPanel)!.borderColor = new Color(r, g, b);
    }

    /** The arrow points where the wind blows, as seen from behind the ball. */
    private refreshWind(): void {
        const { stance, parts } = this.need(GolfGame), { wind } = parts.hole, fromBehind = stance.aim - wind.direction;
        this.show(this.windSpeed, `${wind.speed.toFixed(1)} m/s`);
        this.windArrow!.transform.setLocalRotation(0, 0, (fromBehind * 180) / Math.PI);
    }

    private static boxOf(number: SceneEntity): SceneEntity {
        return number.transform.parent!.parentEntity!;
    }
}
