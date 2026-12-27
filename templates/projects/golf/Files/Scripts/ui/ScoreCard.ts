import { Color, SceneEntity, UiPanel, UiText } from "omega-game-engine";
import type { GolfGame } from "../gameplay/GolfGame";
import type { GolfPlayer } from "../rules/match";
import { formatScore, grade } from "./scores";
import { Looks } from "./Looks";
import { Screen } from "./Screen";
import { UiKit } from "./UiKit";

/** One place of the table. */
interface Cell {
    text: string;
    ink?: string;
    bold?: boolean;
}

/** The widest a turn gets, and what the names and the totals take: on a wide card, and on a phone's. */
const TURN = 44, WIDE = { name: 96, total: 70 }, NARROW = { name: 84, total: 60 };
/** The size of the numbers, and the most of its column that it can be: two digits fit. */
const SIZE = 14, SIZE_PART = 0.66;
/** The height of a row, and the room before a name for the player's dot. */
const HEIGHT = 22, DOT = 14;

/** The scorecard after a hole: every turn so far, and everyone's total. */
export class ScoreCard extends Screen {
    private readonly heading: UiText;
    private readonly table: SceneEntity;
    private readonly next: UiText;
    private madeFor = 0;

    constructor(kit: UiKit, private readonly game: GolfGame) {
        super(kit, "Scorecard", 600);
        this.heading = this.title("");
        this.table = kit.stack(this.card, "Table", { gap: 6 });
        this.next = UiKit.labelOf(kit.mainButton(this.card, "Next", () => game.leaveCard()));
    }

    /** The columns are made for a width: a phone that is turned gets them again. */
    override fitScreen(): void {
        super.fitScreen();
        if (this.visible && this.madeFor !== this.inside) this.fill();
    }

    show(): void {
        this.fill();
        this.visible = true;
    }

    private fill(): void {
        this.madeFor = this.inside;
        const { match, round } = this.game, played = match.turn, turnName = round.mode.turnName.toLowerCase();
        this.heading.text = match.isOver ? "Scorecard" : `After ${turnName} ${played}`;
        this.next.text = match.isOver ? "See the result" : `To ${turnName} ${played + 1}`;

        this.kit.clear(this.table);
        const numbers = Array.from({ length: played }, (_, i) => String(i + 1));
        this.addQuietRow(["", ...numbers, "Total"]);
        if (match.scoring === "strokes") {
            const pars = match.pars.slice(0, played), total = pars.reduce((sum, par) => sum + par, 0);
            this.addQuietRow(["Par", ...pars.map(String), String(total)]);
        }
        match.players.forEach((player, i) => this.addPlayer(player, i));
    }

    private addQuietRow(texts: string[]): void {
        this.addRow(texts.map((text) => ({ text, ink: Looks.INK.muted })));
    }

    private addPlayer(player: GolfPlayer, index: number): void {
        const { match, parts } = this.game, [r, g, b] = parts.colors.of(index);
        const turns = player.scores.slice(0, match.turn).map((score, turn) => this.scoreCell(score, turn));
        let total = formatScore(match, player);
        if (match.scoring === "strokes") total += `  ${formatScore(match, player, true)}`;
        const row = this.addRow([{ text: player.name, bold: true }, ...turns, { text: total, bold: true }]);

        // At the left of the name.
        const dot = Object.assign(new UiPanel(), { color: new Color(r, g, b), radius: 4 });
        this.kit.add(row, "Colour", (rect) => {
            rect.ignoreLayout = true;
            rect.size = { x: 8, y: 8 };
            rect.anchorTo("left");
        }, dot);
    }

    /** The score of a turn: lime when it went well, orange when it went badly. */
    private scoreCell(score: number, turn: number): Cell {
        const { match } = this.game, { lime, orange } = Looks.INK, how = grade(match, score, turn);
        const text = match.scoring === "metres" ? score.toFixed(1) : String(score);
        if (how > 0) return { text, ink: lime, bold: true };
        return how < 0 ? { text, ink: orange } : { text };
    }

    /** The first cell is a name and the last one a total; the turns share what is left. */
    private addRow(cells: Cell[]): SceneEntity {
        const row = this.kit.stack(this.table, "Row", { direction: "row", gap: 0 });
        const columns = this.inside < 420 ? NARROW : WIDE;
        const name = cells[0], turns = cells.slice(1, -1), total = cells[cells.length - 1];
        const turnWidth = Math.min(TURN, (this.inside - columns.name - columns.total) / Math.max(1, turns.length));

        const place = this.kit.stack(row, "Name", { direction: "row", justify: "end" }, (rect) => { rect.size = { x: columns.name, y: HEIGHT }; });
        this.addCell(place, name, columns.name - DOT, SIZE, "left");
        for (const turn of turns) this.addCell(row, turn, turnWidth, Math.min(SIZE, turnWidth * SIZE_PART));
        this.addCell(row, total, columns.total, SIZE);
        return row;
    }

    private addCell(parent: SceneEntity, { text, ink, bold }: Cell, width: number, size: number, align: "left" | "center" = "center"): void {
        const look = Looks.body(size, ink ?? Looks.INK.fg, { weight: bold ? 700 : 400, align, minSize: 8 });
        this.kit.text(parent, text, look, (rect) => { rect.size = { x: width, y: HEIGHT }; });
    }
}
