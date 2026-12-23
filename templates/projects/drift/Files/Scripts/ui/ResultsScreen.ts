import { SceneEntity, UiText } from "omega-game-engine";
import type { RaceField } from "../gameplay/RaceField";
import type { RaceGame } from "../gameplay/RaceGame";
import type { Championship } from "../rules/Championship";
import { Cup, CUPS } from "../rules/Cup";
import { Medals } from "../rules/Medals";
import type { RaceResult } from "../rules/RaceResult";
import { TimeText } from "../rules/TimeText";
import { Looks } from "./Looks";
import { sides, UiKit } from "./UiKit";

const ORDINALS = ["", "1st", "2nd", "3rd", "4th", "5th", "6th"];

/** The end of a race: the order, the laps, the drift points, the medals and the table of the cup. */
export class ResultsScreen {
    readonly root: SceneEntity;
    private readonly title: UiText;
    private readonly body: SceneEntity;
    private readonly next: SceneEntity;
    private readonly again: SceneEntity;

    constructor(private readonly kit: UiKit, private readonly game: RaceGame, private readonly field: RaceField) {
        const ink = Looks.INK;
        this.root = kit.canvas("Results", 10, true);
        kit.veil(this.root, 0.5);
        const box = kit.box(this.root, "Results", (rect) => {
            rect.fitWidth = rect.fitHeight = true;
            rect.anchorTo("center");
        });
        this.title = UiKit.textOf(kit.text(box, "", Looks.display(32, ink.gold, Looks.glow(ink.gold, 0.5))));
        this.body = kit.stack(box, "Body", { gap: 6 });
        const buttons = kit.stack(box, "Buttons", { direction: "row", gap: 10 });
        this.next = kit.button(buttons, "Next race", () => void game.play(game.session!.next()), true);
        this.again = kit.button(buttons, "Race again", () => game.restart(), true);
        kit.button(buttons, "Menu", () => void game.showMenu());
    }

    set visible(visible: boolean) {
        this.root.active = visible;
    }

    show(result: RaceResult): void {
        const cup = this.game.session?.championship ?? null, alone = this.field.racers.length === 1;
        this.title.text = cup?.isOver ? this.cupTitle(cup) : alone ? "Finish" : result.place === 1 ? "Victory!" : `${ORDINALS[result.place]} place`;
        this.kit.clear(this.body);
        // With a cup, its table goes beside the race.
        const tables = this.kit.stack(this.body, "Tables", { direction: "row", gap: 24, align: "start" });
        if (alone) this.kit.text(this.body, TimeText.of(result.total), Looks.display(34, Looks.INK.cyan));
        else this.table(tables, result.order, (racer) => {
            const other = this.field.racers[racer];
            return [other.name, other.race.isDone ? TimeText.of(other.race.total) : "—"];
        });
        this.line(`Best lap ${TimeText.of(result.lap)}`);
        this.line(`${result.points} drift points · best chain ${result.bestChain}`);
        if (result.lapMedal) this.line(`A ${Medals.NAMES[result.lapMedal]} medal for the lap!`, true);
        if (result.driftMedal) this.line(`A ${Medals.NAMES[result.driftMedal]} medal for the drift!`, true);
        if (cup) this.showCup(cup, tables);
        this.next.active = !!cup && !cup.isOver;
        this.again.active = !cup;
    }

    private cupTitle(championship: Championship): string {
        const place = championship.place, name = championship.cup.name;
        return place === 1 ? `${name} won!` : `${ORDINALS[place]} in the ${name}`;
    }

    private showCup(championship: Championship, tables: SceneEntity): void {
        const names = ["You", ...Cup.RIVALS], cup = championship.cup;
        this.table(tables, championship.table(), (racer) => [names[racer], String(championship.points[racer])]);
        if (!championship.isOver) {
            this.line(`${cup.name}: race ${championship.done} of ${cup.races.length}`);
            return;
        }
        const next = CUPS[championship.index + 1]?.name, podium = championship.place <= 3;
        if (next) this.line(podium ? `The ${next} is open!` : "Finish on the podium to open the next cup.", podium);
        else if (championship.place === 1) this.line("You won the last cup!", true);
    }

    /** A list of racers by place: a name and a value each; the player's row is lit. */
    private table(parent: SceneEntity, order: number[], cells: (racer: number) => [string, string]): void {
        const ink = Looks.INK, list = this.kit.stack(parent, "Table", { gap: 2, align: "stretch" });
        order.forEach((racer, i) => {
            const [name, value] = cells(racer), mine = racer === 0;
            const row = this.kit.stack(list, name, { direction: "row", gap: 16, padding: sides(8, 2), justify: "between" }, (rect) => {
                rect.size = { x: 220, y: 24 };
            });
            this.kit.text(row, `${i + 1}. ${name}`, Looks.body(14, mine ? ink.orange : ink.fg, { weight: mine ? 700 : 400 }));
            this.kit.text(row, value, Looks.display(14, mine ? ink.orange : ink.cyan));
        });
    }

    private line(text: string, won = false): void {
        this.kit.text(this.body, text, Looks.body(14, won ? Looks.INK.gold : Looks.INK.fg, won ? { weight: 700 } : {}));
    }
}
