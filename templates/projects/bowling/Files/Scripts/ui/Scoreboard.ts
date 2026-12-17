import type { BowlingGame } from "../gameplay/BowlingGame";
import { ArcadeGame, multiplierFor } from "../rules/arcade";
import { LEAVES, SparesGame } from "../rules/spares";
import { element, write } from "./Dom";

/** Where pins 1 to 10 are in the little diagram (row / column), as seen from the foul line. */
const PIN_PLACES = ["4/4", "3/3", "3/5", "2/2", "2/4", "2/6", "1/1", "1/3", "1/5", "1/7"];

/** The top of the screen: the ten frames, the other players, the pins standing and whose ball it is. */
export class Scoreboard {
    private readonly root: HTMLElement;
    private readonly frames: { root: HTMLElement; boxes: HTMLElement[]; total: HTMLElement }[];
    private readonly players: HTMLElement;
    private readonly pins: HTMLElement[];
    private readonly turn: HTMLElement;

    constructor(parent: HTMLElement, private readonly game: BowlingGame) {
        this.root = element("div", { class: "top", parent });
        const score = element("div", { class: "score", parent: this.root, attributes: { "aria-label": "Score" } });
        this.frames = Array.from({ length: 10 }, (_, i) => this.makeFrame(score, i === 9 ? 3 : 2));
        this.players = element("div", { class: "players", parent: this.root });
        const row = element("div", { class: "row", parent: this.root });
        const diagram = element("div", { class: "pins", parent: row, attributes: { "aria-label": "Pins standing" } });
        this.pins = PIN_PLACES.map((place) => element("i", { style: `grid-area:${place}`, parent: diagram }));
        this.turn = element("div", { class: "turn", parent: row });
    }

    set visible(visible: boolean) {
        this.root.hidden = !visible;
    }

    private makeFrame(parent: HTMLElement, boxCount: number) {
        const root = element("div", { class: "frame", parent });
        const row = element("div", { class: "boxes", parent: root });
        const boxes = Array.from({ length: boxCount }, () => element("span", { parent: row }));
        return { root, boxes, total: element("div", { class: "total", parent: root }) };
    }

    showScore(): void {
        const { match, shownPlayer, parts } = this.game;
        const { game } = match.players[shownPlayer];
        this.root.style.setProperty("--player", parts.colors.css(shownPlayer));
        game.frames().forEach((view, i) => {
            const frame = this.frames[i];
            frame.boxes.forEach((box, k) => write(box, view.marks[k] ?? ""));
            write(frame.total, view.total === null ? "" : String(view.total));
            frame.root.classList.toggle("current", game.next?.frame === i);
        });
        this.showPlayers();
    }

    showPins(): void {
        this.game.parts.deck.pins.forEach((pin, i) => this.pins[i].classList.toggle("down", pin.isDown));
    }

    showTurn(): void {
        const { next, match, player } = this.game;
        write(this.turn, (match.players.length > 1 ? `${player.name} · ` : "") + this.describe(next.frame, next.roll));
    }

    private describe(frame: number, roll: number): string {
        const { game } = this.game.player;
        if (game instanceof ArcadeGame) return `Level ${game.level} (×${multiplierFor(game.level)}) · Round ${frame + 1} · Ball ${roll + 1}`;
        if (game instanceof SparesGame) return `Leave ${frame + 1} of 10 · ${LEAVES[frame].name} ${"★".repeat(LEAVES[frame].stars)}`;
        return `Frame ${frame + 1} · Ball ${roll + 1}`;
    }

    private showPlayers(): void {
        const { match, shownPlayer, parts } = this.game;
        this.players.hidden = match.players.length < 2;
        while (this.players.children.length > match.players.length) this.players.lastElementChild!.remove();
        match.players.forEach((player, i) => {
            let line = this.players.children[i] as HTMLElement | undefined;
            if (!line) {
                line = element("span", { parent: this.players });
                element("i", { class: "dot", parent: line });
                element("span", { parent: line });
            }
            line.style.setProperty("--player", parts.colors.css(i));
            line.className = i === shownPlayer ? "shown" : "";
            write(line.lastElementChild as HTMLElement, `${player.name} ${player.game.score}`);
        });
    }
}
