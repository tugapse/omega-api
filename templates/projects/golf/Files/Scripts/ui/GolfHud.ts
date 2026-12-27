import { ClassMetadata, ClassType, range, Resources, SceneEntity, ScriptBehaviour, tooltip, UiCanvas, UiLayout } from "omega-game-engine";
import { Save } from "../core/Save";
import { StageName } from "../flow/Stage";
import { GolfGame } from "../gameplay/GolfGame";
import { ClubPicker } from "./ClubPicker";
import { CourseOverlay } from "./CourseOverlay";
import { FinalScreen } from "./FinalScreen";
import { HoleBar } from "./HoleBar";
import { Looks } from "./Looks";
import { Messages } from "./Messages";
import { MiniMap } from "./MiniMap";
import { PauseMenu } from "./PauseMenu";
import { PowerBar } from "./PowerBar";
import { ScoreCard } from "./ScoreCard";
import { Screen } from "./Screen";
import { StartMenu } from "./StartMenu";
import { fit, sides, UiKit } from "./UiKit";

/** Narrower than this the numbers go in columns; lower than this there is no room for the controls. */
const NARROW = 640, LOW = 440;

/**
 * The screens and numbers over the course, made with the engine's UI when the
 * game starts; each part is a class of its own in this folder. It follows the
 * game's signals and never changes the game but through its methods.
 */
export class GolfHud extends ScriptBehaviour {
    static metadata: ClassMetadata = {
        name: "GolfHud", type: ClassType.EntityBehaviour, path: "Golf",
        description: "The menu, the scores and the messages of the game.",
    };

    @tooltip("The controls are explained until this many shots were played on this device.")
    @range(0, 20, 1)
    hintShots = 3;

    private readonly _save = new Save("omega-golf");
    private _game!: GolfGame;
    private _kit!: UiKit;
    private _bar!: HoleBar;
    private _clubs!: ClubPicker;
    private _map!: MiniMap;
    private _power!: PowerBar;
    private _messages!: Messages;
    private _mapButton!: SceneEntity;
    private _pauseButton!: SceneEntity;
    private _start!: StartMenu;
    private _card!: ScoreCard;
    private _final!: FinalScreen;
    private _pause!: PauseMenu;
    private _screens: Screen[] = [];

    protected override onReady(): void {
        const game = this._game = this.need(GolfGame), { colors } = game.parts;
        this._kit = new UiKit(this.scene);
        this.own(() => {
            this._kit.removeAll();
            this._screens = [];
        });
        this.buildOverlay();
        this.buildHud();
        this._start = new StartMenu(this._kit, this._save, colors, (setup) => game.startRound(setup));
        this._card = new ScoreCard(this._kit, game);
        this._final = new FinalScreen(this._kit, this._save, game);
        this._pause = new PauseMenu(this._kit, this._save, {
            resume: () => game.setPaused(false), restart: () => game.restart(), menu: () => game.openMenu(),
        });
        this._screens = [this._start, this._card, this._final, this._pause];
        this.follow();
        this.arrange();
        this.showStage(game.stage);
        (Resources.for().gl!.canvas as HTMLCanvasElement).focus({ preventScroll: true });
    }

    /** The lines over the course are under everything else and reach the edges of the screen. */
    private buildOverlay(): void {
        const layer = this._kit.canvas("Course lines", -1);
        layer.getBehaviour(UiCanvas)!.safeArea = false;
        this._kit.add(layer, "Lines", (rect) => rect.anchorTo("stretch"), new CourseOverlay(this._game));
    }

    private buildHud(): void {
        const kit = this._kit, game = this._game, { controls } = game.parts, hud = kit.canvas("Golf HUD", 0);
        this._bar = new HoleBar(kit, hud, game);
        this._map = new MiniMap(kit, hud, game);
        this._power = new PowerBar(kit, hud, game);
        this._clubs = new ClubPicker(kit, hud, game, (step) => controls.onClub.emit(step));
        this._messages = new Messages(kit, hud);
        const buttons = kit.stack(hud, "Buttons", { direction: "row", gap: 10 }, (rect) => {
            fit(rect);
            rect.anchorTo("bottom-right", { x: 14, y: 20 });
        });
        this._pauseButton = kit.roundButton(buttons, "II", 42, () => game.setPaused(true));
        this._mapButton = kit.button(buttons, "Map", () => controls.onMap.emit(), fit, 13);
        Object.assign(UiKit.panelOf(this._mapButton), Looks.glass(18, Looks.INK.cyan));
        this._mapButton.getBehaviour(UiLayout)!.padding = sides(16, 10);
        this.lightMap(false);
    }

    private lightMap(on: boolean): void {
        const { cyan, dark } = Looks.INK;
        UiKit.panelOf(this._mapButton).color = Looks.color(on ? cyan : dark, on ? 1 : 0.78);
        UiKit.labelOf(this._mapButton).color = Looks.color(on ? dark : cyan);
    }

    private follow(): void {
        const game = this._game, { colors } = game.parts;
        this.own(game.onStage.on((stage) => this.showStage(stage)));
        this.own(game.stance.onChange.on(() => this._power.refresh()));
        this.own(game.onResult.on((result) => this._messages.showResult(result)));
        this.own(game.onAnnounce.on((text) => this._messages.announce(text, colors.of(game.match.current))));
        this.own(game.onPaused.on((paused) => { this._pause.visible = paused; }));
        this.own(game.onMap.on((shown) => {
            this.lightMap(shown);
            this._map.visible = !shown;
        }));
        this.own(game.onHit.on(() => { if (!game.player.cpu) this._save.set("shots", this.shots + 1); }));
    }

    private showStage(stage: StageName): void {
        const isIntro = stage === "intro", onCourse = !["menu", "card", "over"].includes(stage);
        const isPlaying = onCourse && !isIntro;
        const isAiming = stage === "aim" && !this._game.player.cpu;

        // The numbers and the buttons.
        this._bar.visible = onCourse;
        this._pauseButton.active = onCourse;
        this._clubs.visible = isPlaying;
        this._map.visible = isPlaying && !this._game.mapView;
        this._mapButton.active = isAiming;
        this._power.visible = stage === "aim" || stage === "swing";

        // The messages.
        if (isIntro) this.introduce();
        this._messages.introVisible = isIntro;
        this._messages.hintVisible = isAiming && this.shots < this.hintShots && this._kit.height > LOW;
        if (stage !== "result") this._messages.hideResult();

        // The screens over the game.
        this._start.visible = stage === "menu";
        if (stage === "card") this._card.show();
        else this._card.visible = false;
        if (stage === "over") this._final.show();
        else this._final.visible = false;
    }

    private introduce(): void {
        const { match, round, parts } = this._game, { hole } = parts, messages = this._messages;
        if (match.scoring === "points") return messages.showIntro("Driving range", "Practice", "Aim for the rings");
        if (match.scoring === "metres") return messages.showIntro(`Challenge ${match.turn + 1} of ${match.turns}`, hole.title, "The nearest to the flag");
        messages.showIntro(`${round.mode.turnName} ${hole.number}`, hole.title, `Par ${hole.par} · ${Math.round(hole.length)} m`);
    }

    private get shots(): number {
        return this._save.get("shots", 0);
    }

    /** Fits everything to the size of the screen, which can change at any time. */
    private arrange(): void {
        const { width, height } = this._kit, narrow = width < NARROW;
        this._kit.fitScreen();
        this._bar.arrange(narrow);
        this._messages.arrange(narrow);
        this._map.arrange(width, height, narrow);
        this._power.arrange(width);
        for (const screen of this._screens) screen.fitScreen();
    }

    override update(_dt: number): void {
        if (!this._screens.length) return;
        this.arrange();
        if (this._game.stage === "menu") return;
        this._bar.refresh();
        this._clubs.refresh();
    }
}
