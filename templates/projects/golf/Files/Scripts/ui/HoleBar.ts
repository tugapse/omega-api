import { Color, SceneEntity, UiLayout, UiText } from "omega-game-engine";
import type { GolfGame } from "../gameplay/GolfGame";
import { lieName, metres } from "../rules/outcome";
import { formatScore } from "./scores";
import { Looks } from "./Looks";
import { fit, UiKit } from "./UiKit";

/** The top of the screen: the hole, whose turn it is, the strokes, the distance, the lie and the wind. */
export class HoleBar {
    private readonly groups: SceneEntity[];
    private readonly chips = new Map<string, { chip: SceneEntity; value: UiText }>();
    private readonly hole: UiText;
    private readonly player: { chip: SceneEntity; name: UiText };
    private readonly arrow: UiText;
    private readonly wind: UiText;

    constructor(private readonly kit: UiKit, parent: SceneEntity, private readonly game: GolfGame) {
        const { lime, fg, cyan } = Looks.INK;
        const [left, right] = this.groups = (["top-left", "top-right"] as const).map((corner) => kit.stack(parent, corner, { gap: 6 }, (rect) => {
            fit(rect);
            rect.anchorTo(corner, { x: 14, y: 10 });
        }));
        this.hole = kit.text(kit.chip(left, "Hole"), "", Looks.body(13, lime, { weight: 600 }));
        const player = kit.chip(left, "Player");
        this.player = { chip: player, name: kit.text(player, "", Looks.body(13, fg, { weight: 600 })) };
        for (const name of ["Par", "Strokes", "Total"]) this.add(left, name);
        for (const name of ["Flag", "On"]) this.add(right, name);
        const wind = kit.chip(right, "Wind");
        this.arrow = kit.text(wind, "↑", Looks.body(14, cyan, { weight: 800 }), (rect) => { rect.size = { x: 16, y: 16 }; });
        this.wind = kit.text(wind, "", Looks.body(13, fg, { weight: 600 }));
    }

    private add(parent: SceneEntity, name: string): void {
        const chip = this.kit.chip(parent, name), { gold, fg } = Looks.INK;
        this.kit.text(chip, name, Looks.body(11, gold, { weight: 700 }));
        this.chips.set(name, { chip, value: this.kit.text(chip, "", Looks.body(13, fg, { weight: 600 })) });
    }

    set visible(visible: boolean) {
        for (const group of this.groups) group.active = visible;
    }

    /** In a row, or in a column on a narrow screen. */
    arrange(narrow: boolean): void {
        this.groups.forEach((group, i) => {
            const layout = group.getBehaviour(UiLayout)!;
            layout.direction = narrow ? "column" : "row";
            layout.align = narrow ? (i ? "end" : "start") : "center";
        });
    }

    private show(name: string, text: string | null): void {
        const { chip, value } = this.chips.get(name)!;
        chip.active = text !== null;
        if (text !== null) value.text = text;
    }

    refresh(): void {
        const { match, round, player, strokes, metresLeft, target, parts } = this.game;
        const { hole, ball } = parts;
        const countsStrokes = match.scoring === "strokes";
        this.hole.text = countsStrokes ? `${hole.number} · ${hole.title}` : `${round.mode.turnName} ${match.turn + 1} of ${match.turns}`;
        this.show("Par", countsStrokes ? String(hole.par) : null);
        this.show("Strokes", countsStrokes ? String(strokes) : null);
        this.show("Total", player.scores.length ? formatScore(match, player, true) : null);
        this.show("Flag", match.scoring === "points" ? null : metres(metresLeft));
        this.show("On", lieName(target.field.ground.surface(ball.spot.x, ball.spot.z)));
        this.refreshPlayer();
        this.refreshWind();
    }

    /** Whose turn it is, in their colour. Who plays alone knows. */
    private refreshPlayer(): void {
        const { match, player, parts } = this.game, [r, g, b] = parts.colors.of(match.current);
        this.player.chip.active = match.players.length > 1;
        this.player.name.text = player.name;
        Object.assign(UiKit.panelOf(this.player.chip), { border: 2, borderColor: new Color(r, g, b) });
    }

    /** The arrow points where the wind blows, as seen from behind the ball. */
    private refreshWind(): void {
        const { wind } = this.game.parts.hole, fromBehind = this.game.stance.aim - wind.direction;
        this.wind.text = `${wind.speed.toFixed(1)} m/s`;
        this.arrow.parent.transform.setLocalRotation(0, 0, (fromBehind * 180) / Math.PI);
    }
}
