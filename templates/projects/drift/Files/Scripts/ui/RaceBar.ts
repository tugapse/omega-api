import type { PlayerRun } from "../gameplay/PlayerRun";
import type { Racer } from "../gameplay/RaceField";
import { bestLap, currentLap, raceTime, standings } from "../rules/race";
import { formatTime } from "../rules/times";
import { element, write } from "./Dom";

/** The race in numbers: the place, the lap, the times, the points and the turbo. */
export class RaceBar {
    private readonly root: HTMLElement;
    private readonly values = new Map<string, HTMLElement>();
    private readonly turbo: HTMLElement;
    private readonly charge: HTMLElement;

    constructor(parent: HTMLElement, private readonly run: PlayerRun) {
        this.root = element("div", { class: "numbers", parent });
        for (const name of ["Place", "Lap", "Time", "Best", "Points"]) {
            const chip = element("div", { class: `chip ${name.toLowerCase()}`, text: name, parent: this.root });
            this.values.set(name, element("b", { class: "display", parent: chip }));
        }
        this.turbo = element("div", { class: "chip turbo", text: "Turbo", parent: this.root });
        this.charge = element("i", { parent: element("div", { parent: this.turbo }) });
    }

    set visible(visible: boolean) {
        this.root.hidden = !visible;
    }

    refresh(racers: readonly Racer[]): void {
        const { race, car: { state } } = racers[0], { score, ghost } = this.run;
        const show = (name: string, text: string) => write(this.values.get(name)!, text);
        this.values.get("Place")!.parentElement!.hidden = racers.length < 2;
        show("Place", `${standings(racers.map((racer) => racer.race)).indexOf(0) + 1}/${racers.length}`);
        show("Lap", `${currentLap(race)}/${race.laps}`);
        show("Time", formatTime(raceTime(race) - race.lapStart));
        show("Best", formatTime(Math.min(bestLap(race), ghost?.time ?? Infinity)));
        show("Points", String(score.total));
        const on = state.boost > 0;
        this.charge.style.width = `${Math.round((on ? 1 : score.charge) * 100)}%`;
        this.turbo.classList.toggle("on", on);
        this.turbo.classList.toggle("full", !on && score.charge >= 1);
    }
}
