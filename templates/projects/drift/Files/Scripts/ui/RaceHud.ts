import { ClassMetadata, ClassType, entity, header, Resources, SceneEntity, ScriptBehaviour, UiButton } from "omega-game-engine";
import { LapDone, PlayerRun } from "../gameplay/PlayerRun";
import { RaceField } from "../gameplay/RaceField";
import { RaceGame, RaceStage } from "../gameplay/RaceGame";
import { TimeText } from "../rules/TimeText";
import { DriftMeter } from "./DriftMeter";
import { Messages } from "./Messages";
import { part } from "../core/parts";
import { RaceBar } from "./RaceBar";
import { SpeedDial } from "./SpeedDial";
import { StartLights } from "./StartLights";

/**
 * Shows the numbers and the messages over the race when they are needed. The
 * parts are entities of the prefab "HUD", each with a script of its own.
 */
export class RaceHud extends ScriptBehaviour {
    static metadata: ClassMetadata = {
        name: "RaceHud", type: ClassType.EntityBehaviour, path: "Drift/UI",
        description: "Shows the numbers and the messages of the race.",
    };

    @header("Buttons")
    @entity(UiButton) putBack: SceneEntity | null = null;
    @entity(UiButton) pause: SceneEntity | null = null;

    protected override onReady(): void {
        const game = this.need(RaceGame), run = this.need(PlayerRun);
        this.own(part(this.putBack, UiButton).onClick.subscribe(() => game.putBack()));
        this.own(part(this.pause, UiButton).onClick.subscribe(() => game.pause()));
        this.own(game.onStage.on((stage) => this.showStage(stage)));
        this.own(this.need(RaceField).onGrid.on(() => this.clearMessages()));
        this.own(run.onGo.on(() => this.need(Messages).show("Go!", "", 1)));
        this.own(run.onLap.on((lap) => this.announceLap(lap)));
        this.own(run.onScore.on(({ event, banked }) => {
            if (event === "banked") this.need(DriftMeter).showResult(`+${banked}`);
            if (event === "lost") this.need(DriftMeter).showResult("Lost!");
            if (event === "turbo") this.need(Messages).show("Turbo!", "", 1.2);
        }));
        this.showStage(game.stage);
        // The keys work from the start, without a click on the game.
        (Resources.for().gl!.canvas as HTMLCanvasElement).focus({ preventScroll: true });
    }

    override update(dt: number): void {
        const { racers } = this.need(RaceField);
        if (!racers.length || !this.need(RaceGame).isDriving) return;
        const { car, race } = racers[0];
        this.need(RaceBar).refresh(racers);
        this.need(SpeedDial).refresh(car.state);
        this.need(DriftMeter).refresh(this.need(PlayerRun).score, car.state, dt);
        this.need(StartLights).refresh(race);
        this.need(Messages).refresh(dt);
    }

    private showStage(stage: RaceStage): void {
        const isRacing = stage === "race" || stage === "pause";
        this.need(RaceBar).visible = this.need(SpeedDial).visible = isRacing;
        this.putBack!.active = this.pause!.active = stage === "race";
        if (!isRacing) this.clearMessages();
    }

    private clearMessages(): void {
        this.need(DriftMeter).clear();
        this.need(StartLights).clear();
        this.need(Messages).clear();
    }

    private announceLap({ time, delta, left }: LapDone): void {
        const isRecord = delta !== null && delta < 0;
        this.need(Messages).show(`${isRecord ? "Record!" : "Lap"} ${TimeText.of(time)}`, delta === null ? "" : TimeText.delta(delta));
        if (left === 1) this.need(Messages).showNext("Last lap");
    }
}
