import { Save } from "../core/Save";
import type { GolfGame } from "../gameplay/GolfGame";
import type { GolfPlayer } from "../rules/match";
import { formatScore } from "./scores";
import { element, write } from "./Dom";

/** The end of a round: everyone's score, best first, and the record of who plays alone. */
export class FinalScreen {
    private readonly root: HTMLElement;
    private readonly title: HTMLElement;
    private readonly ranking: HTMLElement;
    private readonly record: HTMLElement;

    constructor(parent: HTMLElement, private readonly save: Save, private readonly game: GolfGame) {
        this.root = element("div", { class: "screen", parent });
        const card = element("div", { class: "card", parent: this.root });
        this.title = element("h2", { class: "display", parent: card });
        this.ranking = element("div", { parent: card });
        this.record = element("p", { class: "record", parent: card });
        element("button", { class: "main", text: "Play again", parent: card, onClick: () => game.restart() });
        element("button", { class: "ghost", text: "Menu", parent: card, onClick: () => game.openMenu() });
        this.hide();
    }

    hide(): void {
        this.root.hidden = true;
    }

    show(): void {
        const { match } = this.game, ranking = match.ranking();
        const tied = ranking.length > 1 && match.total(ranking[0]) === match.total(ranking[1]);
        write(this.title, ranking.length < 2 ? "Final score" : tied ? "It's a tie!" : `${ranking[0].name} wins!`);
        this.ranking.replaceChildren(...ranking.map((player) => this.line(player)));
        // A record only means something for one person on their own, over a whole game.
        const alone = match.players.length === 1 && match.turns > 1;
        write(this.record, alone ? this.recordLine(match.total(match.players[0])) : "");
        this.root.hidden = false;
    }

    private line(player: GolfPlayer): HTMLElement {
        const { match, parts } = this.game, line = element("div", { class: "rank" });
        element("i", { class: "dot", style: `--player:${parts.colors.css(match.players.indexOf(player))}`, parent: line });
        element("span", { text: player.name, parent: line });
        if (match.scoring === "strokes") element("em", { text: formatScore(match, player, true), parent: line });
        element("b", { text: formatScore(match, player), parent: line });
        return line;
    }

    private recordLine(total: number): string {
        const { mode, match } = this.game.round, key = `best.${mode.id}`, best = this.save.get<number | null>(key, null);
        const better = best === null || (match.scoring === "points" ? total > best : total < best);
        if (!better) return `Your record: ${match.scoring === "metres" ? best.toFixed(1) : best}`;
        this.save.set(key, total);
        return best === null ? "" : "New record!";
    }
}
