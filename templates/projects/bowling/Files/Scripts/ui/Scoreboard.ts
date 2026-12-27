import { ClassMetadata, ClassType, Color, entity, header, SceneEntity, ScriptBehaviour, tooltip, UiCanvas, UiPanel, UiRect, UiText, unit } from "omega-game-engine";
import { part, partsIn } from "../core/parts";
import { BowlingGame } from "../gameplay/BowlingGame";
import { ArcadeGame, multiplierFor } from "../rules/arcade";
import { LEAVES, SparesGame } from "../rules/spares";
import { PinDiagram } from "./PinDiagram";
import { PlayerTag } from "./PlayerTag";
import { ScoreFrame } from "./ScoreFrame";

/** The top of the screen: the ten frames, the players, the pins standing and whose ball it is. */
export class Scoreboard extends ScriptBehaviour {
    static metadata: ClassMetadata = {
        name: "Scoreboard", type: ClassType.EntityBehaviour, path: "Bowling/UI",
        description: "The score of the match, at the top of the screen.",
    };

    @header("Parts")
    @tooltip("The column with everything in it.")
    @entity(UiRect) box: SceneEntity | null = null;

    @tooltip("Holds the ten frames.")
    @entity frames: SceneEntity | null = null;

    @tooltip("The line in the colour of the player.")
    @entity(UiPanel) playerLine: SceneEntity | null = null;

    @tooltip("Holds a tag for each player.")
    @entity players: SceneEntity | null = null;

    @entity("PinDiagram") pins: SceneEntity | null = null;
    @entity(UiText) turn: SceneEntity | null = null;

    @header("Size")
    @tooltip("It is this wide, or as wide as a narrower screen lets it be.")
    @unit("px")
    widest = 560;

    @tooltip("The space at its sides.")
    @unit("px")
    around = 12;

    set visible(visible: boolean) {
        this.box!.active = visible;
    }

    /** The frames of the player who bowls, and everyone's total. */
    showScore(): void {
        const { match, shownPlayer, parts } = this.game, { game } = match.players[shownPlayer], views = game.frames();
        const [r, g, b] = parts.colors.of(shownPlayer);
        part(this.playerLine, UiPanel).color = new Color(r, g, b);
        partsIn(this.frames!, ScoreFrame).forEach((frame, i) => frame.fill(views[i], game.next?.frame === i));

        this.players!.active = match.players.length > 1;
        partsIn(this.players!, PlayerTag).forEach((tag, i) => {
            const player = match.players[i];
            tag.parent.active = !!player;
            if (player) tag.fill(`${player.name} ${player.game.score}`, parts.colors.of(i), i === shownPlayer);
        });
    }

    showPins(): void {
        part(this.pins, PinDiagram).show(this.game.parts.deck.pins.map((pin) => !pin.isDown));
    }

    /** Whose ball it is, and which one. */
    showTurn(): void {
        const { next, match, player } = this.game, name = match.players.length > 1 ? `${player.name} · ` : "";
        part(this.turn, UiText).text = name + this.describe(next.frame, next.roll);
    }

    private describe(frame: number, roll: number): string {
        const { game } = this.game.player;
        if (game instanceof ArcadeGame) return `Level ${game.level} (×${multiplierFor(game.level)}) · Round ${frame + 1} · Ball ${roll + 1}`;
        if (game instanceof SparesGame) return `Leave ${frame + 1} of 10 · ${LEAVES[frame].name} ${"★".repeat(LEAVES[frame].stars)}`;
        return `Frame ${frame + 1} · Ball ${roll + 1}`;
    }

    private get game(): BowlingGame {
        return this.need(BowlingGame);
    }

    override update(): void {
        const width = UiCanvas.of(this.parent)?.width;
        if (width) part(this.box, UiRect).size.x = Math.min(this.widest, width - 2 * this.around);
    }
}
