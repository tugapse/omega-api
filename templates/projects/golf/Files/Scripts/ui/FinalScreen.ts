import { Color, SceneEntity, UiPanel, UiText } from "omega-game-engine";
import { Save } from "../core/Save";
import type { GolfGame } from "../gameplay/GolfGame";
import type { GolfPlayer } from "../rules/match";
import { formatScore } from "./scores";
import { Looks } from "./Looks";
import { Screen } from "./Screen";
import { fit, UiKit } from "./UiKit";

/** The end of a round: everyone's score, best first, and the record of who plays alone. */
export class FinalScreen extends Screen {
    private readonly heading: UiText;
    private readonly ranking: SceneEntity;
    private readonly record: UiText;

    constructor(kit: UiKit, private readonly save: Save, private readonly game: GolfGame) {
        super(kit, "Final score");
        this.heading = this.title("");
        this.ranking = kit.stack(this.card, "Ranking", { align: "stretch", gap: 8 });
        this.record = this.paragraph(Looks.INK.cyan);
        kit.mainButton(this.card, "Play again", () => game.restart());
        kit.button(this.card, "Menu", () => game.openMenu());
    }

    show(): void {
        const { match } = this.game, ranking = match.ranking();
        const tied = ranking.length > 1 && match.total(ranking[0]) === match.total(ranking[1]);
        this.heading.text = ranking.length < 2 ? "Final score" : tied ? "It's a tie!" : `${ranking[0].name} wins!`;
        this.kit.clear(this.ranking);
        for (const player of ranking) this.line(player);
        // A record only means something for one person on their own, over a whole game.
        const alone = match.players.length === 1 && match.turns > 1;
        this.record.text = alone ? this.recordLine(match.total(match.players[0])) : "";
        this.record.parent.active = !!this.record.text;
        this.visible = true;
    }

    private line(player: GolfPlayer): void {
        const { kit } = this, { match, parts } = this.game, { fg, muted, gold } = Looks.INK;
        const line = kit.stack(this.ranking, player.name, { direction: "row", gap: 8 }), [r, g, b] = parts.colors.of(match.players.indexOf(player));
        kit.add(line, "Colour", (rect) => { rect.size = { x: 10, y: 10 }; }, Object.assign(new UiPanel(), { color: new Color(r, g, b), radius: 5 }));
        kit.text(line, player.name, Looks.body(17, fg, { weight: 700 }));
        if (match.scoring === "strokes") kit.text(line, formatScore(match, player, true), Looks.body(12, muted));
        kit.text(line, formatScore(match, player), Looks.body(22, gold, { weight: 800, align: "right" }), (rect) => {
            fit(rect);
            rect.grow = 1;
        });
    }

    private recordLine(total: number): string {
        const { mode, match } = this.game.round, key = `best.${mode.id}`, best = this.save.get<number | null>(key, null);
        const better = best === null || (match.scoring === "points" ? total > best : total < best);
        if (!better) return `Your record: ${match.scoring === "metres" ? best.toFixed(1) : best}`;
        this.save.set(key, total);
        return best === null ? "" : "New record!";
    }
}
