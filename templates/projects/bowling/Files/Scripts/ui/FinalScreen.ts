import { Save } from "../core/Save";
import type { BowlingGame } from "../gameplay/BowlingGame";
import { ArcadeGame } from "../rules/arcade";
import { Player } from "../rules/match";
import { SparesGame } from "../rules/spares";
import { element, write } from "./Dom";

/** The end of a match: everyone's score, best first, and the record of who plays alone. */
export class FinalScreen {
    private readonly root: HTMLElement;
    private readonly ranking: HTMLElement;
    private readonly record: HTMLElement;

    constructor(parent: HTMLElement, private readonly save: Save, private readonly game: BowlingGame) {
        this.root = element("div", { class: "screen", parent });
        const card = element("div", { class: "card", parent: this.root });
        element("h2", { class: "display", text: "Final score", parent: card });
        this.ranking = element("div", { parent: card });
        this.record = element("p", { class: "record", parent: card });
        element("button", { class: "main", text: "Play again", parent: card, onClick: () => game.startMatch() });
        element("button", { class: "ghost", text: "Menu", parent: card, onClick: () => game.openMenu() });
        this.hide();
    }

    hide(): void {
        this.root.hidden = true;
    }

    show(): void {
        const { match } = this.game;
        this.ranking.replaceChildren(...match.ranking().flatMap((player) => this.lines(player)));
        // A record only means something for one person on their own.
        write(this.record, match.players.length === 1 ? this.recordLine(match.player.game.score) : "");
        this.root.hidden = false;
    }

    private lines(player: Player): HTMLElement[] {
        const line = element("div", { class: "rank" });
        const color = this.game.parts.colors.css(this.game.match.players.indexOf(player));
        element("i", { class: "dot", style: `--player:${color}`, parent: line });
        element("span", { text: player.name, parent: line });
        element("em", { text: this.extra(player), parent: line });
        element("b", { text: String(player.game.score), parent: line });
        const marks = player.game.frames().map((frame) => frame.marks.join("") || "·").join(" ");
        return [line, element("div", { class: "marks", text: marks })];
    }

    private extra({ game }: Player): string {
        if (game instanceof ArcadeGame) return `Level ${game.level}`;
        return game instanceof SparesGame ? `${game.cleared} of 10` : "";
    }

    private recordLine(score: number): string {
        const key = `best.${this.game.setup.mode.id}`;
        const best = this.save.get(key, 0);
        if (score <= best) return `Your record: ${best}`;
        this.save.set(key, score);
        return best ? "New record!" : "";
    }
}
