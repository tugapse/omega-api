import { ClassMetadata, ClassType, entity, header, SceneEntity, tooltip, UiButton, UiText } from "omega-game-engine";
import { GolfGame } from "../gameplay/GolfGame";
import type { GolfPlayer } from "../rules/match";
import { part, partsIn } from "./parts";
import { formatScore, grade } from "./scores";
import { ScoreRow } from "./ScoreRow";
import { Screen } from "./Screen";

/** The widest a turn gets, and what the names and the totals take: on a wide card, and on a phone's. */
const TURN = 44, WIDE = { name: 96, total: 70 }, NARROW = { name: 84, total: 60 };
/** What is in a card narrower than this has the columns of a phone. */
const NARROW_CARD = 420;

/** The scorecard after a hole: every turn so far, and everyone's total. */
export class ScoreCard extends Screen {
    static metadata: ClassMetadata = {
        name: "ScoreCard", type: ClassType.EntityBehaviour, path: "Golf/UI",
        description: "The scorecard after each hole.",
    };

    @header("Texts")
    @entity(UiText) heading: SceneEntity | null = null;

    @header("Table")
    @entity("ScoreRow") numbers: SceneEntity | null = null;
    @entity("ScoreRow") pars: SceneEntity | null = null;
    @tooltip("Holds a row for each player.")
    @entity players: SceneEntity | null = null;

    @header("Go")
    @entity(UiButton) next: SceneEntity | null = null;

    protected override onStart(): void {
        super.onStart();
        const game = this.need(GolfGame);
        this.own(part(this.next, UiButton).onClick.subscribe(() => game.leaveCard()));
        this.own(game.onStage.on((stage) => {
            this.visible = stage === "card";
            if (this.visible) this.fill();
        }));
    }

    private fill(): void {
        const { match, round, parts } = this.need(GolfGame), played = match.turn, turnName = round.mode.turnName.toLowerCase();
        part(this.heading, UiText).text = match.isOver ? "Scorecard" : `After ${turnName} ${played}`;
        partsIn(this.next!, UiText)[0].text = match.isOver ? "See the result" : `To ${turnName} ${played + 1}`;

        const numbers = Array.from({ length: played }, (_, i) => ({ text: String(i + 1) }));
        part(this.numbers, ScoreRow).fill("", numbers, "Total");
        const pars = match.pars.slice(0, played), course = pars.reduce((sum, par) => sum + par, 0);
        this.pars!.active = match.scoring === "strokes";
        part(this.pars, ScoreRow).fill("Par", pars.map((par) => ({ text: String(par) })), String(course));

        partsIn(this.players!, ScoreRow).forEach((row, i) => {
            const player = match.players[i];
            row.parent.active = !!player;
            if (!player) return;
            row.color = parts.colors.of(i);
            this.fillPlayer(row, player);
        });
    }

    private fillPlayer(row: ScoreRow, player: GolfPlayer): void {
        const { match } = this.need(GolfGame);
        const turns = player.scores.slice(0, match.turn).map((score, turn) => ({
            text: match.scoring === "metres" ? score.toFixed(1) : String(score),
            grade: grade(match, score, turn),
        }));
        let total = formatScore(match, player);
        if (match.scoring === "strokes") total += `  ${formatScore(match, player, true)}`;
        row.fill(player.name, turns, total);
    }

    /** The turns share what the names and the totals leave: a phone that is turned gets other columns. */
    override update(dt: number): void {
        super.update(dt);
        if (!this.visible) return;
        const { name, total } = this.inside < NARROW_CARD ? NARROW : WIDE, turns = this.need(GolfGame).match.turn;
        const turn = Math.min(TURN, (this.inside - name - total) / Math.max(1, turns));
        for (const row of partsIn(this.card!, ScoreRow)) row.fit({ name, turn, total });
    }
}
