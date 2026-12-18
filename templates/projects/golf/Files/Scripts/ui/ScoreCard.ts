import type { GolfGame } from "../gameplay/GolfGame";
import type { GolfPlayer } from "../rules/match";
import { formatScore, grade } from "./scores";
import { element, write } from "./Dom";

/** The scorecard after a hole: every turn so far, and everyone's total. */
export class ScoreCard {
    private readonly root: HTMLElement;
    private readonly title: HTMLElement;
    private readonly table: HTMLElement;
    private readonly next: HTMLElement;

    constructor(parent: HTMLElement, private readonly game: GolfGame) {
        this.root = element("div", { class: "screen", parent });
        const card = element("div", { class: "card wide", parent: this.root });
        this.title = element("h2", { class: "display", parent: card });
        this.table = element("table", { parent: element("div", { class: "scroll", parent: card }) });
        this.next = element("button", { class: "main", parent: card, onClick: () => game.leaveCard() });
        this.hide();
    }

    hide(): void {
        this.root.hidden = true;
    }

    show(): void {
        const { match, round } = this.game, played = match.turn, turn = round.mode.turnName.toLowerCase();
        write(this.title, match.isOver ? "Scorecard" : `After ${turn} ${played}`);
        write(this.next, match.isOver ? "See the result" : `To ${turn} ${played + 1}`);
        const turns = Array.from({ length: played }, (_, i) => i);
        const lines = [this.line("th", ["", ...turns.map((i) => String(i + 1)), "Total"])];
        if (match.scoring === "strokes") {
            const pars = match.pars.slice(0, played);
            lines.push(this.line("td", ["Par", ...pars.map(String), String(pars.reduce((sum, par) => sum + par, 0))], "par"));
        }
        this.table.replaceChildren(...lines, ...match.players.map((player, i) => this.player(player, i, played)));
        this.root.hidden = false;
    }

    private line(tag: "th" | "td", texts: string[], name = ""): HTMLElement {
        const row = element("tr", { class: name });
        for (const text of texts) element(tag, { text, parent: row });
        return row;
    }

    private player(player: GolfPlayer, index: number, played: number): HTMLElement {
        const { match, parts } = this.game, scores = player.scores.slice(0, played);
        const show = (score: number) => (match.scoring === "metres" ? score.toFixed(1) : String(score));
        const row = this.line("td", [player.name, ...scores.map(show), formatScore(match, player)]);
        scores.forEach((score, i) => {
            const good = grade(match, score, i);
            if (good) row.children[i + 1].className = good > 0 ? "good" : "bad";
        });
        row.firstElementChild!.prepend(element("i", { class: "dot", style: `--player:${parts.colors.css(index)}` }));
        if (match.scoring === "strokes") row.lastElementChild!.append(element("small", { text: ` ${formatScore(match, player, true)}` }));
        return row;
    }
}
