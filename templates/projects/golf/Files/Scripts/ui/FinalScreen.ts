import { ClassMetadata, ClassType, entity, header, SceneEntity, tooltip, UiButton, UiText } from "omega-game-engine";
import { Save } from "../core/Save";
import { GolfGame } from "../gameplay/GolfGame";
import type { GolfPlayer } from "../rules/match";
import { part, partsIn } from "./parts";
import { RankingRow } from "./RankingRow";
import { formatScore } from "./scores";
import { Screen } from "./Screen";

/** The end of a round: everyone's score, best first, and the record of who plays alone. */
export class FinalScreen extends Screen {
    static metadata: ClassMetadata = {
        name: "FinalScreen", type: ClassType.EntityBehaviour, path: "Golf/UI",
        description: "The scores at the end of a game.",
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

    private readonly _save = new Save("omega-golf");

    protected override onStart(): void {
        super.onStart();
        const game = this.need(GolfGame);
        this.own(part(this.again, UiButton).onClick.subscribe(() => game.restart()));
        this.own(part(this.menu, UiButton).onClick.subscribe(() => game.openMenu()));
        this.own(game.onStage.on((stage) => {
            this.visible = stage === "over";
            if (this.visible) this.fill();
        }));
    }

    private fill(): void {
        const { match, parts } = this.need(GolfGame), ranking = match.ranking();
        part(this.heading, UiText).text = this.headingOf(ranking);
        partsIn(this.ranking!, RankingRow).forEach((row, i) => {
            const player = ranking[i];
            row.parent.active = !!player;
            if (!player) return;
            const toPar = match.scoring === "strokes" ? formatScore(match, player, true) : "";
            row.fill(player.name, parts.colors.of(match.players.indexOf(player)), formatScore(match, player), toPar);
        });
        // A record only means something for one person on their own, over a whole game.
        const isAlone = match.players.length === 1 && match.turns > 1;
        const record = isAlone ? this.recordLine(match.total(match.players[0])) : "";
        part(this.record, UiText).text = record;
        this.record!.active = !!record;
    }

    private headingOf([first, second]: GolfPlayer[]): string {
        const { match } = this.need(GolfGame);
        if (!second) return "Final score";
        return match.total(first) === match.total(second) ? "It's a tie!" : `${first.name} wins!`;
    }

    private recordLine(total: number): string {
        const { mode, match } = this.need(GolfGame).round, key = `best.${mode.id}`, best = this._save.get<number | null>(key, null);
        const isBetter = best === null || (match.scoring === "points" ? total > best : total < best);
        if (!isBetter) return `Your record: ${match.scoring === "metres" ? best.toFixed(1) : best}`;
        this._save.set(key, total);
        return best === null ? "" : "New record!";
    }
}
