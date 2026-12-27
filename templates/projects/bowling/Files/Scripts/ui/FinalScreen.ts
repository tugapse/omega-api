import { ClassMetadata, ClassType, entity, header, SceneEntity, tooltip, UiButton, UiText } from "omega-game-engine";
import { part, partsIn } from "../core/parts";
import { Save } from "../core/Save";
import { BowlingGame } from "../gameplay/BowlingGame";
import { ArcadeGame } from "../rules/arcade";
import { Player } from "../rules/match";
import { SparesGame } from "../rules/spares";
import { RankingRow } from "./RankingRow";
import { Screen } from "./Screen";

/** The end of a match: everyone's score, best first, and the record of who plays alone. */
export class FinalScreen extends Screen {
    static metadata: ClassMetadata = {
        name: "FinalScreen", type: ClassType.EntityBehaviour, path: "Bowling/UI",
        description: "The scores at the end of a match.",
    };

    @header("Texts")
    @entity(UiText) heading: SceneEntity | null = null;
    @entity(UiText) record: SceneEntity | null = null;

    @header("Scores")
    @tooltip("Holds a row for each player.")
    @entity ranking: SceneEntity | null = null;

    @header("Buttons")
    @entity(UiButton) again: SceneEntity | null = null;
    @entity(UiButton) menu: SceneEntity | null = null;

    private readonly _save = new Save("omega-bowling");

    protected override onStart(): void {
        super.onStart();
        const game = this.need(BowlingGame);
        this.own(part(this.again, UiButton).onClick.subscribe(() => game.startMatch()));
        this.own(part(this.menu, UiButton).onClick.subscribe(() => game.openMenu()));
        this.own(game.onStage.on((stage) => {
            this.visible = stage === "over";
            if (this.visible) this.fill();
        }));
    }

    private fill(): void {
        const { match, parts } = this.need(BowlingGame), ranking = match.ranking();
        part(this.heading, UiText).text = this.headingOf(ranking);
        partsIn(this.ranking!, RankingRow).forEach((row, i) => {
            const player = ranking[i];
            row.parent.active = !!player;
            if (!player) return;
            const marks = player.game.frames().map((frame) => frame.marks.join("") || "·").join("  ");
            row.fill(player.name, parts.colors.of(match.players.indexOf(player)), player.game.score, this.extra(player), marks);
        });
        // A record only means something for one person on their own.
        const record = match.players.length === 1 ? this.recordLine(match.player.game.score) : "";
        part(this.record, UiText).text = record;
        this.record!.active = !!record;
    }

    private headingOf([first, second]: Player[]): string {
        if (!second) return "Final score";
        return first.game.score === second.game.score ? "It's a tie!" : `${first.name} wins!`;
    }

    private extra({ game }: Player): string {
        if (game instanceof ArcadeGame) return `Level ${game.level}`;
        return game instanceof SparesGame ? `${game.cleared} of 10` : "";
    }

    private recordLine(score: number): string {
        const key = `best.${this.need(BowlingGame).setup.mode.id}`, best = this._save.get(key, 0);
        if (score <= best) return `Your record: ${best}`;
        this._save.set(key, score);
        return best ? "New record!" : "";
    }
}
