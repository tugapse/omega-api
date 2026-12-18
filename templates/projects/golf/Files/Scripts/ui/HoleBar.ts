import type { GolfGame } from "../gameplay/GolfGame";
import { lieName, metres } from "../rules/outcome";
import { formatScore } from "./scores";
import { element, write } from "./Dom";

/** The top of the screen: the hole, whose turn it is, the strokes, the distance, the lie and the wind. */
export class HoleBar {
    private readonly root: HTMLElement;
    private readonly chips = new Map<string, HTMLElement>();
    private readonly hole: HTMLElement;
    private readonly player: HTMLElement;
    private readonly arrow: HTMLElement;
    private readonly wind: HTMLElement;

    constructor(parent: HTMLElement, private readonly game: GolfGame) {
        this.root = element("div", { class: "top", parent });
        const left = element("div", { class: "group", parent: this.root }), right = element("div", { class: "group end", parent: this.root });
        this.hole = element("span", { class: "chip hole", parent: left });
        this.player = element("span", { class: "chip player", parent: left });
        for (const name of ["Par", "Strokes", "Total"]) this.add(left, name);
        for (const name of ["Flag", "On"]) this.add(right, name);
        const wind = element("span", { class: "chip wind", parent: right, attributes: { "aria-label": "Wind" } });
        this.arrow = element("i", { text: "↑", parent: wind });
        this.wind = element("span", { parent: wind });
    }

    private add(parent: HTMLElement, name: string): void {
        const chip = element("span", { class: "chip", parent });
        element("b", { text: name, parent: chip });
        this.chips.set(name, element("span", { parent: chip }));
    }

    set visible(visible: boolean) {
        this.root.hidden = !visible;
    }

    private show(name: string, text: string | null): void {
        const value = this.chips.get(name)!;
        value.parentElement!.hidden = text === null;
        if (text !== null) write(value, text);
    }

    /** Called every frame: it only touches what changed. */
    refresh(): void {
        const { game } = this, { match, round, player } = game, { hole, ball, colors } = game.parts;
        const { scoring } = match, strokes = scoring === "strokes";
        write(this.hole, strokes ? `${hole.number.value} · ${hole.title}` : `${round.mode.turnName} ${match.turn + 1} of ${match.turns}`);
        this.player.hidden = match.players.length < 2;
        write(this.player, player.name);
        this.player.style.setProperty("--player", colors.css(match.current));
        this.show("Par", strokes ? String(hole.par.value) : null);
        this.show("Strokes", strokes ? String(game.strokes) : null);
        this.show("Total", player.scores.length ? formatScore(match, player, true) : null);
        this.show("Flag", scoring === "points" ? null : metres(game.metresLeft));
        this.show("On", lieName(game.target.field.ground.surface(ball.spot.x, ball.spot.z)));
        write(this.wind, `${hole.wind.speed.toFixed(1)} m/s`);
        // The arrow points where the wind blows, as seen from behind the ball.
        const turn = `rotate(${Math.round(((hole.wind.direction - game.stance.aim) * 180) / Math.PI)}deg)`;
        if (this.arrow.style.transform !== turn) this.arrow.style.transform = turn;
    }
}
