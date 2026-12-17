import { ClassMetadata, ClassType } from "omega-game-engine";
import { DriveControls } from "../gameplay/DriveControls";
import { PlayerRun } from "../gameplay/PlayerRun";
import { RaceField } from "../gameplay/RaceField";
import { RaceGame, RaceStage } from "../gameplay/RaceGame";
import { formatDelta, formatTime } from "../rules/times";
import { element } from "./Dom";
import { DriftMeter } from "./DriftMeter";
import { DriveDial } from "./DriveDial";
import { HudBehaviour } from "./HudBehaviour";
import { HudLayer } from "./HudLayer";
import { MainMenu } from "./MainMenu";
import { Messages } from "./Messages";
import { PauseMenu } from "./PauseMenu";
import { RaceBar } from "./RaceBar";
import { ResultsScreen } from "./ResultsScreen";
import { STYLE } from "./style";
import { TouchWheel } from "./TouchWheel";

/** The screens and numbers over the race. It follows the game's signals and never changes the game but through its methods. */
export class RaceHud extends HudBehaviour {
    static metadata: ClassMetadata = {
        name: "RaceHud", type: ClassType.EntityBehaviour, path: "Drift",
        description: "The menu, the numbers and the messages of the race.",
    };

    protected readonly _style = STYLE;
    private _bar!: RaceBar;
    private _dial!: DriveDial;
    private _drift!: DriftMeter;
    private _messages!: Messages;

    constructor() {
        super("RaceHud");
    }

    protected build({ root }: HudLayer): void {
        const game = this.need(RaceGame), run = this.need(PlayerRun), field = this.need(RaceField);
        this._bar = new RaceBar(root, run);
        this._dial = new DriveDial(root);
        this._drift = new DriftMeter(root);
        this._messages = new Messages(root);
        const touch = TouchWheel.wanted ? new TouchWheel(root, this.need(DriveControls)) : null;
        const buttons = element("div", { class: "buttons", parent: root });
        element("button", { text: "↺", parent: buttons, attributes: { "aria-label": "Back to the road" }, onClick: () => game.putBack() });
        element("button", { text: "II", parent: buttons, attributes: { "aria-label": "Pause" }, onClick: () => game.pause() });
        const loading = element("div", { class: "screen loading display", text: "Omega Drift", parent: root });
        const menu = new MainMenu(root, game), pause = new PauseMenu(root, game), results = new ResultsScreen(root, game, field);

        const showStage = (stage: RaceStage) => {
            const racing = stage === "race" || stage === "pause";
            this._bar.visible = this._dial.visible = racing;
            buttons.hidden = stage !== "race";
            loading.hidden = stage !== "loading";
            menu.visible = stage === "menu";
            pause.visible = stage === "pause";
            results.visible = stage === "results";
            if (touch) touch.visible = stage === "race";
            if (!racing) {
                this._drift.clear();
                this._messages.clear();
            }
        };
        this.own(game.onStage.on(showStage));
        this.own(game.onResult.on((result) => results.show(result)));
        this.own(field.onGrid.on(() => {
            this._drift.clear();
            this._messages.clear();
        }));
        this.follow(run);
        showStage(game.stage);
    }

    /** Puts what happens to the player in words. */
    private follow(run: PlayerRun): void {
        const messages = this._messages;
        this.own(run.onGo.on(() => messages.flash("", "Go!", "", 1)));
        this.own(run.onScore.on(({ event, banked }) => {
            if (event === "banked") this._drift.pop(`+${banked}`);
            if (event === "lost") this._drift.pop("Lost!");
            if (event === "turbo") messages.flash("", "Turbo!", "", 1.2);
        }));
        this.own(run.onLap.on(({ time, delta, left }) => {
            messages.flash(delta !== null && delta < 0 ? "Record! " : "Lap ", formatTime(time), delta === null ? "" : ` ${formatDelta(delta)}`);
            if (left === 1) messages.then("Last lap");
        }));
    }

    protected override onUpdate(dt: number): void {
        super.onUpdate(dt);
        const { racers } = this.need(RaceField);
        if (!racers.length || !this.need(RaceGame).isDriving) return;
        const { car: { state }, race } = racers[0];
        this._bar.refresh(racers);
        this._dial.refresh(state);
        this._drift.refresh(this.need(PlayerRun).score, state, dt);
        this._messages.refresh(race, dt);
    }
}
