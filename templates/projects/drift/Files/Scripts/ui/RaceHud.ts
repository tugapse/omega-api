import { ClassMetadata, ClassType, SceneEntity, UiButton, UiPanel } from "omega-game-engine";
import { GameBehaviour } from "../core/GameBehaviour";
import { DriveControls } from "../gameplay/DriveControls";
import { PlayerRun } from "../gameplay/PlayerRun";
import { RaceField } from "../gameplay/RaceField";
import { RaceGame, RaceStage } from "../gameplay/RaceGame";
import { TimeText } from "../rules/TimeText";
import { DriftMeter } from "./DriftMeter";
import { Looks } from "./Looks";
import { MainMenu } from "./MainMenu";
import { Messages } from "./Messages";
import { PauseMenu } from "./PauseMenu";
import { RaceBar } from "./RaceBar";
import { ResultsScreen } from "./ResultsScreen";
import { SpeedDial } from "./SpeedDial";
import { TouchControls } from "./TouchControls";
import { fit, UiKit } from "./UiKit";

/**
 * The interface of the race, made with the engine's UI when the game starts:
 * the numbers over the race, and the menu, pause and results screens. Each
 * part is a class of its own in this folder. It follows the game's signals,
 * and changes the game only through its methods.
 */
export class RaceHud extends GameBehaviour {
    static metadata: ClassMetadata = {
        name: "RaceHud", type: ClassType.EntityBehaviour, path: "Drift",
        description: "The menu, the numbers and the messages of the race.",
    };

    private _kit!: UiKit;
    private _hud!: SceneEntity;
    private _bar!: RaceBar;
    private _dial!: SpeedDial;
    private _drift!: DriftMeter;
    private _messages!: Messages;
    private _buttons!: SceneEntity;
    private _loading!: SceneEntity;
    private _menu!: MainMenu;
    private _pause!: PauseMenu;
    private _results!: ResultsScreen;
    private _touch: TouchControls | null = null;

    constructor() {
        super("RaceHud");
    }

    /** Built once every behaviour has started. */
    protected override onReady(): void {
        const game = this.need(RaceGame), run = this.need(PlayerRun), field = this.need(RaceField);
        this._kit = new UiKit(this.scene);
        this.own(() => this._kit.removeAll());
        this.buildHud(game, run);
        this._menu = new MainMenu(this._kit, game);
        this._pause = new PauseMenu(this._kit, game);
        this._results = new ResultsScreen(this._kit, game, field);
        if (TouchControls.wanted) this._touch = new TouchControls(this._kit, this.need(DriveControls));
        this._loading = this.buildLoading();

        this.own(game.onStage.on((stage) => this.showStage(stage)));
        this.own(game.onResult.on((result) => this._results.show(result)));
        this.own(field.onGrid.on(() => this.clearMessages()));
        this.listenTo(run);
        this.showStage(game.stage);
    }

    protected override onUpdate(dt: number): void {
        const racers = this.need(RaceField).racers;
        if (!this._hud || !racers.length || !this.need(RaceGame).isDriving) return;
        const player = racers[0];
        this._bar.refresh(racers);
        this._dial.refresh(player.car.state);
        this._drift.refresh(this.need(PlayerRun).score, player.car.state, dt);
        this._messages.refresh(player.race, dt);
    }

    /** What is over the race: the numbers, the speed, the drift, the messages and two buttons. */
    private buildHud(game: RaceGame, run: PlayerRun): void {
        const kit = this._kit;
        this._hud = kit.canvas("Race HUD", 0);
        this._bar = new RaceBar(kit, this._hud, run);
        this._dial = new SpeedDial(kit, this._hud);
        this._drift = new DriftMeter(kit, this._hud);
        this._messages = new Messages(kit, this._hud);
        this._buttons = kit.stack(this._hud, "Buttons", { direction: "row", gap: 8 }, (rect) => {
            fit(rect);
            rect.anchorTo("top-right", { x: 14, y: 12 });
        });
        this.roundButton("↺", () => game.putBack());
        this.roundButton("II", () => game.pause());
    }

    private roundButton(label: string, onClick: () => void): void {
        const ink = Looks.INK, button = new UiButton();
        button.onClick.subscribe(onClick);
        const round = this._kit.stack(this._buttons, label, {}, (rect) => { rect.size = { x: 42, y: 42 }; },
            Object.assign(new UiPanel(), Looks.glass(21, ink.cyan)), button);
        this._kit.text(round, label, Looks.display(16, ink.cyan));
    }

    private buildLoading(): SceneEntity {
        const ink = Looks.INK, loading = this._kit.canvas("Loading", 20, true);
        this._kit.veil(loading, 0.85);
        this._kit.text(loading, "Omega Drift", Looks.display(44, ink.orange, Looks.glow(ink.orange)), (rect) => {
            fit(rect);
            rect.anchorTo("center");
        });
        return loading;
    }

    private showStage(stage: RaceStage): void {
        const racing = stage === "race" || stage === "pause";
        this._bar.visible = this._dial.visible = racing;
        this._buttons.active = stage === "race";
        this._loading.active = stage === "loading";
        this._menu.visible = stage === "menu";
        this._pause.visible = stage === "pause";
        this._results.visible = stage === "results";
        if (this._touch) this._touch.visible = stage === "race";
        if (!racing) this.clearMessages();
    }

    private clearMessages(): void {
        this._drift.clear();
        this._messages.clear();
    }

    /** Puts what happens to the player in words. */
    private listenTo(run: PlayerRun): void {
        this.own(run.onGo.on(() => this._messages.flash("Go!", "", 1)));
        this.own(run.onScore.on(({ event, banked }) => {
            if (event === "banked") this._drift.pop(`+${banked}`);
            if (event === "lost") this._drift.pop("Lost!");
            if (event === "turbo") this._messages.flash("Turbo!", "", 1.2);
        }));
        this.own(run.onLap.on(({ time, delta, left }) => {
            const record = delta !== null && delta < 0;
            this._messages.flash(`${record ? "Record!" : "Lap"} ${TimeText.of(time)}`, delta === null ? "" : TimeText.delta(delta));
            if (left === 1) this._messages.then("Last lap");
        }));
    }
}
