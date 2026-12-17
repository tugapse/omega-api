import type { RaceField } from "../gameplay/RaceField";
import type { RaceGame } from "../gameplay/RaceGame";
import type { Championship } from "../rules/Championship";
import { CUPS, RIVALS } from "../rules/cups";
import { MEDALS } from "../rules/medals";
import type { RaceResult } from "../rules/RaceResult";
import { formatTime } from "../rules/times";
import { element, write } from "./Dom";

const ORDINALS = ["", "1st", "2nd", "3rd", "4th", "5th", "6th"];

/** The end of a race: the order, the laps, the drift points, the medals and the table of the cup. */
export class ResultsScreen {
    private readonly root: HTMLElement;
    private readonly card: HTMLElement;
    private readonly title: HTMLElement;
    private readonly body: HTMLElement;
    private readonly next: HTMLElement;
    private readonly again: HTMLElement;

    constructor(parent: HTMLElement, private readonly game: RaceGame, private readonly field: RaceField) {
        this.root = element("div", { class: "screen", parent });
        const card = this.card = element("div", { class: "card", parent: this.root });
        this.title = element("h2", { class: "display", parent: card });
        this.body = element("div", { class: "results", parent: card });
        this.next = element("button", { class: "main", text: "Next race", parent: card, onClick: () => void game.play(game.session!.next()) });
        this.again = element("button", { class: "main", text: "Race again", parent: card, onClick: () => game.restart() });
        element("button", { class: "ghost", text: "Menu", parent: card, onClick: () => void game.showMenu() });
        this.root.hidden = true;
    }

    set visible(visible: boolean) {
        this.root.hidden = !visible;
    }

    show(result: RaceResult): void {
        const cup = this.game.session?.championship ?? null, alone = this.field.racers.length === 1;
        write(this.title, cup?.isOver ? this.cupTitle(cup) : alone ? "Finish" : result.place === 1 ? "Victory!" : `${ORDINALS[result.place]} place`);
        this.body.replaceChildren();
        this.card.classList.toggle("wide", !!cup);
        // With a cup, its table goes beside the race.
        const tables = element("div", { class: "tables", parent: this.body });
        if (alone) element("p", { class: "total display", text: formatTime(result.total), parent: this.body });
        else this.table(tables, result.order, (racer) => {
            const { name, race } = this.field.racers[racer];
            return [name, race.phase === "done" ? formatTime(race.total) : "—"];
        });
        this.line(`Best lap ${formatTime(result.lap)}`);
        this.line(`${result.points} drift points · best chain ${result.bestChain}`);
        for (const [won, what] of [[result.lapMedal, "lap"], [result.driftMedal, "drift"]] as const) {
            if (won) this.line(`A ${MEDALS[won]} medal for the ${what}!`, "won");
        }
        if (cup) this.showCup(cup, tables);
        this.next.hidden = !cup || cup.isOver;
        this.again.hidden = !!cup;
    }

    private cupTitle({ place, cup }: Championship): string {
        return place === 1 ? `${cup.name} won!` : `${ORDINALS[place]} in the ${cup.name}`;
    }

    private showCup(championship: Championship, tables: HTMLElement): void {
        const { cup, done, points, place, isOver, index } = championship, names = ["You", ...RIVALS];
        this.table(tables, championship.table(), (racer) => [names[racer], String(points[racer])]);
        if (!isOver) return this.line(`${cup.name}: race ${done} of ${cup.races.length}`);
        const next = CUPS[index + 1]?.name;
        if (next) this.line(place > 3 ? "Finish on the podium to open the next cup." : `The ${next} is open!`, place > 3 ? "" : "won");
        else if (place === 1) this.line("You won the last cup!", "won");
    }

    private table(parent: HTMLElement, order: number[], cells: (racer: number) => [string, string]): void {
        const list = element("div", { parent });
        order.forEach((racer, i) => {
            const [name, value] = cells(racer), line = element("div", { class: racer ? "rank" : "rank mine", parent: list });
            element("span", { text: `${i + 1}. ${name}`, parent: line });
            element("b", { text: value, parent: line });
        });
    }

    private line(text: string, name = ""): void {
        element("p", { class: name, text, parent: this.body });
    }
}
