import { SceneEntity, UiProgress, UiText } from "omega-game-engine";
import type { PlayerRun } from "../gameplay/PlayerRun";
import type { Racer } from "../gameplay/Racer";
import { Race } from "../rules/Race";
import { TimeText } from "../rules/TimeText";
import { Looks } from "./Looks";
import { fit, UiKit } from "./UiKit";

/** The race in numbers, in the top left corner: the place, the lap, the times, the points and the turbo. */
export class RaceBar {
    readonly root: SceneEntity;
    private readonly place: SceneEntity;
    private readonly values = new Map<string, UiText>();
    private readonly turbo: SceneEntity;
    private readonly charge: UiProgress;

    constructor(kit: UiKit, parent: SceneEntity, private readonly run: PlayerRun) {
        const ink = Looks.INK;
        this.root = kit.stack(parent, "Race numbers", { gap: 5, align: "start" }, (rect) => {
            fit(rect);
            rect.anchorTo("top-left", { x: 14, y: 12 });
        });
        for (const name of ["Place", "Lap", "Time", "Best", "Points"]) {
            const chip = kit.chip(this.root, name);
            kit.text(chip, name, Looks.body(13, ink.muted));
            const size = name === "Time" ? 19 : 15;
            this.values.set(name, UiKit.textOf(kit.text(chip, "", Looks.display(size, name === "Time" ? ink.fg : ink.cyan))));
        }
        this.place = this.root.transform.children[0].parentEntity!;
        this.turbo = kit.chip(this.root, "Turbo");
        kit.text(this.turbo, "Turbo", Looks.body(13, ink.muted));
        this.charge = Object.assign(new UiProgress(), {
            value: 0, trackColor: Looks.color("#2a2438"), fillColor: Looks.color(ink.cyan), radius: 4, inset: 0,
        });
        kit.add(this.turbo, "Charge", (rect) => { rect.size = { x: 90, y: 8 }; }, this.charge);
    }

    set visible(visible: boolean) {
        this.root.active = visible;
    }

    refresh(racers: readonly Racer[]): void {
        const player = racers[0], race = player.race, score = this.run.score, ghost = this.run.ghost;
        this.place.active = racers.length > 1;
        this.show("Place", `${Race.standings(racers.map((racer) => racer.race)).indexOf(0) + 1}/${racers.length}`);
        this.show("Lap", `${race.lap}/${race.laps}`);
        this.show("Time", TimeText.of(race.lapTime));
        this.show("Best", TimeText.of(Math.min(race.bestLap, ghost?.time ?? Infinity)));
        this.show("Points", String(score.total));
        this.showTurbo(player.car.state.boost > 0, score.charge);
    }

    private show(name: string, text: string): void {
        this.values.get(name)!.text = text;
    }

    /** The bar fills with drift points: gold when full, pink while the turbo lasts. */
    private showTurbo(on: boolean, charge: number): void {
        const ink = Looks.INK, full = !on && charge >= 1;
        this.charge.value = on ? 1 : charge;
        this.charge.fillColor = Looks.color(on ? ink.pink : full ? ink.gold : ink.cyan);
        UiKit.panelOf(this.turbo).borderColor = Looks.color(on ? ink.cyan : full ? ink.gold : ink.line);
    }
}
