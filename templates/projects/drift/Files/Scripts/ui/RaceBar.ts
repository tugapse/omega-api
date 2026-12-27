import { ClassMetadata, ClassType, Color, entity, header, SceneEntity, ScriptBehaviour, UiPanel, UiProgress, UiText } from "omega-game-engine";
import { PlayerRun } from "../gameplay/PlayerRun";
import type { Racer } from "../gameplay/Racer";
import { Race } from "../rules/Race";
import { TimeText } from "../rules/TimeText";
import { part } from "../core/parts";

/** The race in numbers: the place, the lap, the times, the points and the turbo. */
export class RaceBar extends ScriptBehaviour {
    static metadata: ClassMetadata = {
        name: "RaceBar", type: ClassType.EntityBehaviour, path: "Drift/UI",
        description: "Writes the place, the lap, the times, the points and the turbo.",
    };

    @header("Texts")
    @entity(UiText) place: SceneEntity | null = null;
    @entity(UiText) lap: SceneEntity | null = null;
    @entity(UiText) time: SceneEntity | null = null;
    @entity(UiText) best: SceneEntity | null = null;
    @entity(UiText) points: SceneEntity | null = null;

    @header("Turbo")
    @entity(UiPanel) turboBox: SceneEntity | null = null;
    @entity(UiProgress) turboBar: SceneEntity | null = null;
    filling = new Color(0.176, 0.886, 1, 1);
    full = new Color(1, 0.824, 0.247, 1);
    burning = new Color(1, 0.243, 0.647, 1);

    private _edge!: Color;

    protected override onStart(): void {
        this._edge = part(this.turboBox, UiPanel).borderColor;
    }

    set visible(visible: boolean) {
        this.parent.active = visible;
    }

    refresh(racers: readonly Racer[]): void {
        const { race, car } = racers[0], { score, ghost } = this.need(PlayerRun);
        const order = Race.standings(racers.map((racer) => racer.race));
        // Alone on the track there is no place to show.
        this.place!.transform.parent!.parentEntity!.active = racers.length > 1;
        part(this.place, UiText).text = `${order.indexOf(0) + 1}/${racers.length}`;
        part(this.lap, UiText).text = `${race.lap}/${race.laps}`;
        part(this.time, UiText).text = TimeText.of(race.lapTime);
        part(this.best, UiText).text = TimeText.of(Math.min(race.bestLap, ghost?.time ?? Infinity));
        part(this.points, UiText).text = String(score.total);
        this.showTurbo(car.state.boost > 0, score.charge);
    }

    /** The bar fills with drift points. */
    private showTurbo(isBurning: boolean, charge: number): void {
        const isFull = !isBurning && charge >= 1, bar = part(this.turboBar, UiProgress);
        bar.value = isBurning ? 1 : charge;
        bar.fillColor = isBurning ? this.burning : isFull ? this.full : this.filling;
        part(this.turboBox, UiPanel).borderColor = isBurning || isFull ? bar.fillColor : this._edge;
    }
}
