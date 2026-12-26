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
        const { match, round } = this.game, played = match.turn, turn = round.mode.turnName.toLowerCase(), { muted } = Looks.INK;
        this.heading.text = match.isOver ? "Scorecard" : `After ${turn} ${played}`;
        this.next.text = match.isOver ? "See the result" : `To ${turn} ${played + 1}`;
        this.kit.clear(this.table);
        const quiet = (texts: string[]) => this.row(texts.map((text) => ({ text, ink: muted })));
        quiet(["", ...Array.from({ length: played }, (_, i) => String(i + 1)), "Total"]);
        if (match.scoring === "strokes") {
            const pars = match.pars.slice(0, played);
            quiet(["Par", ...pars.map(String), String(pars.reduce((sum, par) => sum + par, 0))]);
        }
        match.players.forEach((player, i) => this.player(player, i, played));
    }

    private player(player: GolfPlayer, index: number, played: number): void {
        const { match, parts } = this.game, { lime, orange } = Looks.INK;
        const turns = player.scores.slice(0, played).map((score, i): Cell => {
            const good = grade(match, score, i);
            return { text: match.scoring === "metres" ? score.toFixed(1) : String(score), ink: good > 0 ? lime : good ? orange : undefined, bold: good > 0 };
        });
        const total = formatScore(match, player) + (match.scoring === "strokes" ? `  ${formatScore(match, player, true)}` : "");
        const row = this.row([{ text: player.name, bold: true }, ...turns, { text: total, bold: true }]), [r, g, b] = parts.colors.of(index);
        // At the left of the name.
        this.kit.add(row, "Colour", (rect) => {
            rect.ignoreLayout = true;
            rect.size = { x: 8, y: 8 };
            rect.anchorTo("left");
        }, Object.assign(new UiPanel(), { color: new Color(r, g, b), radius: 4 }));
    }

    /** The first cell is a name and the last one a total; the turns share what is left. */
    private row(cells: Cell[]): SceneEntity {
        const { kit } = this, turns = cells.length - 2, { name, total } = this.inside < 420 ? NARROW : WIDE;
        const wide = Math.min(TURN, (this.inside - name - total) / Math.max(1, turns));
        const row = kit.stack(this.table, "Row", { direction: "row", gap: 0 });
        cells.forEach(({ text, ink, bold }, i) => {
            const first = i === 0, size = first || i > turns ? SIZE : Math.min(SIZE, wide * SIZE_PART), look = Looks.body(size, ink ?? Looks.INK.fg, { weight: bold ? 700 : 400, align: first ? "left" : "center", minSize: 8 });
            const place = first ? kit.stack(row, "Name", { direction: "row", justify: "end" }, (rect) => { rect.size = { x: name, y: 22 }; }) : row;
            kit.text(place, text, look, (rect) => { rect.size = { x: first ? name - 14 : i > turns ? total : wide, y: 22 }; });
        });
        return row;
    }
}
