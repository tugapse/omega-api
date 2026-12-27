import { ClassMetadata, ClassType, entity, header, SceneEntity, UiButton, UiText } from "omega-game-engine";
import { RaceField } from "../gameplay/RaceField";
import { RaceGame } from "../gameplay/RaceGame";
import type { Championship } from "../rules/Championship";
import { Cup, CUPS } from "../rules/Cup";
import { Medals } from "../rules/Medals";
import type { RaceResult } from "../rules/RaceResult";
import { TimeText } from "../rules/TimeText";
import { part, partsIn } from "../core/parts";
import { ResultRow } from "./ResultRow";
import { Screen } from "./Screen";

const ORDINALS = ["", "1st", "2nd", "3rd", "4th", "5th", "6th"];

/** The end of a race: the order, the laps, the drift points, the medals and the table of the cup. */
export class ResultsScreen extends Screen {
    static metadata: ClassMetadata = {
        name: "ResultsScreen", type: ClassType.EntityBehaviour, path: "Drift/UI",
        description: "The screen at the end of a race.",
    };

    @header("Tables")
    @entity raceTable: SceneEntity | null = null;
    @entity cupTable: SceneEntity | null = null;

    @header("Texts")
    @entity(UiText) heading: SceneEntity | null = null;
    /** The time of the race, for who raced alone. */
    @entity(UiText) time: SceneEntity | null = null;
    @entity(UiText) bestLap: SceneEntity | null = null;
    @entity(UiText) drift: SceneEntity | null = null;
    @entity(UiText) lapMedal: SceneEntity | null = null;
    @entity(UiText) driftMedal: SceneEntity | null = null;
    @entity(UiText) cupNews: SceneEntity | null = null;

    @header("Buttons")
    @entity(UiButton) next: SceneEntity | null = null;
    @entity(UiButton) again: SceneEntity | null = null;
    @entity(UiButton) menu: SceneEntity | null = null;

    protected override onStart(): void {
        super.onStart();
        const game = this.need(RaceGame);
        this.own(game.onResult.on((result) => this.fill(result)));
        this.own(game.onStage.on((stage) => { this.visible = stage === "results"; }));
        this.own(part(this.next, UiButton).onClick.subscribe(() => void game.play(game.session!.next())));
        this.own(part(this.again, UiButton).onClick.subscribe(() => game.restart()));
        this.own(part(this.menu, UiButton).onClick.subscribe(() => void game.showMenu()));
    }

    private fill(result: RaceResult): void {
        const cup = this.need(RaceGame).session?.championship ?? null, { racers } = this.need(RaceField), isAlone = racers.length === 1;
        part(this.heading, UiText).text = cup?.isOver ? ResultsScreen.cupHeading(cup) : isAlone ? "Finish" : ResultsScreen.placeHeading(result.place);

        ResultsScreen.write(this.time, isAlone ? TimeText.of(result.total) : "");
        this.raceTable!.active = !isAlone;
        ResultsScreen.fillTable(this.raceTable!, result.order, (racer) => {
            const { name, race } = racers[racer];
            return [name, race.isDone ? TimeText.of(race.total) : "—"];
        });

        ResultsScreen.write(this.bestLap, `Best lap ${TimeText.of(result.lap)}`);
        ResultsScreen.write(this.drift, `${result.points} drift points · best chain ${result.bestChain}`);
        ResultsScreen.write(this.lapMedal, result.lapMedal ? `A ${Medals.NAMES[result.lapMedal]} medal for the lap!` : "");
        ResultsScreen.write(this.driftMedal, result.driftMedal ? `A ${Medals.NAMES[result.driftMedal]} medal for the drift!` : "");

        this.showCup(cup);
        this.next!.active = !!cup && !cup.isOver;
        this.again!.active = !cup;
        this.firstButton = !cup ? this.again : cup.isOver ? this.menu : this.next;
    }

    private showCup(championship: Championship | null): void {
        this.cupTable!.active = !!championship;
        ResultsScreen.write(this.cupNews, championship ? ResultsScreen.newsOf(championship) : "");
        if (!championship) return;
        const names = ["You", ...Cup.RIVALS];
        ResultsScreen.fillTable(this.cupTable!, championship.table(), (racer) => [names[racer], String(championship.points[racer])]);
    }

    private static placeHeading(place: number): string {
        return place === 1 ? "Victory!" : `${ORDINALS[place]} place`;
    }

    private static cupHeading({ place, cup }: Championship): string {
        return place === 1 ? `${cup.name} won!` : `${ORDINALS[place]} in the ${cup.name}`;
    }

    private static newsOf(championship: Championship): string {
        const { cup, done, isOver, index, place } = championship, next = CUPS[index + 1]?.name;
        if (!isOver) return `${cup.name}: race ${done} of ${cup.races.length}`;
        if (next) return place <= 3 ? `The ${next} is open!` : "Finish on the podium to open the next cup.";
        return place === 1 ? "You won the last cup!" : "";
    }

    /** The racers by place, with a name and a value each. Racer 0 is the player. */
    private static fillTable(table: SceneEntity, order: number[], cells: (racer: number) => [string, string]): void {
        partsIn(table, ResultRow).forEach((row, i) => {
            row.parent.active = i < order.length;
            if (i >= order.length) return;
            const [name, value] = cells(order[i]);
            row.show(`${i + 1}. ${name}`, value, order[i] === 0);
        });
    }

    /** A line without words takes no room. */
    private static write(slot: SceneEntity | null, words: string): void {
        part(slot, UiText).text = words;
        slot!.active = words !== "";
    }
}
