import { ClassMetadata, ClassType, entity, header, range, Resources, SceneEntity, ScriptBehaviour, tooltip, UiButton } from "omega-game-engine";
import { Save } from "../core/Save";
import { StageName } from "../flow/Stage";
import { GolfGame } from "../gameplay/GolfGame";
import { ButtonLight } from "./ButtonLight";
import { ClubPicker } from "./ClubPicker";
import { HoleBar } from "./HoleBar";
import { Messages } from "./Messages";
import { MiniMap } from "./MiniMap";
import { part } from "./parts";
import { PowerBar } from "./PowerBar";

/**
 * Shows each part of the interface at its time. The parts are entities of the
 * prefab "HUD", each with a script of its own. It follows the game's signals
 * and never changes the game but through its methods.
 */
export class GolfHud extends ScriptBehaviour {
    static metadata: ClassMetadata = {
        name: "GolfHud", type: ClassType.EntityBehaviour, path: "Golf/UI",
        description: "Shows the numbers, the map and the messages when the game needs them.",
    };

    @tooltip("The controls are explained until this many shots were played on this device.")
    @range(0, 20, 1)
    hintShots = 3;

    @header("Buttons")
    @entity(UiButton)
    pauseButton: SceneEntity | null = null;

    @entity(UiButton)
    mapButton: SceneEntity | null = null;

    private readonly _save = new Save("omega-golf");

    protected override onReady(): void {
        const game = this.game, { colors, controls } = game.parts;
        this.own(part(this.pauseButton, UiButton).onClick.subscribe(() => game.setPaused(true)));
        this.own(part(this.mapButton, UiButton).onClick.subscribe(() => controls.onMap.emit()));

        this.own(game.onStage.on((stage) => this.showStage(stage)));
        this.own(game.stance.onChange.on(() => this.need(PowerBar).refresh()));
        this.own(game.onResult.on((result) => this.need(Messages).showResult(result)));
        this.own(game.onAnnounce.on((text) => this.need(Messages).announce(text, colors.of(game.match.current))));
        this.own(game.onMap.on((shown) => this.showMapView(shown)));
        this.own(game.onHit.on(() => { if (!game.player.cpu) this._save.set("shots", this.shots + 1); }));

        this.showMapView(false);
        this.showStage(game.stage);
        (Resources.for().gl!.canvas as HTMLCanvasElement).focus({ preventScroll: true });
    }

    private get game(): GolfGame {
        return this.need(GolfGame);
    }

    /** The shots played on this device so far. */
    private get shots(): number {
        return this._save.get("shots", 0);
    }

    /** From above the hole, the small map is not needed. */
    private showMapView(shown: boolean): void {
        part(this.mapButton, ButtonLight).on = shown;
        this.need(MiniMap).visible = !shown;
    }

    private showStage(stage: StageName): void {
        const isIntro = stage === "intro", onCourse = !["menu", "card", "over"].includes(stage);
        const isPlaying = onCourse && !isIntro;
        const isAiming = stage === "aim" && !this.game.player.cpu;

        this.need(HoleBar).visible = onCourse;
        this.need(ClubPicker).visible = isPlaying;
        this.need(MiniMap).visible = isPlaying && !this.game.mapView;
        this.need(PowerBar).visible = stage === "aim" || stage === "swing";
        this.pauseButton!.active = onCourse;
        this.mapButton!.active = isAiming;

        const messages = this.need(Messages);
        if (isIntro) this.introduce();
        messages.introVisible = isIntro;
        messages.hintVisible = isAiming && this.shots < this.hintShots;
        if (stage !== "result") messages.hideResult();
    }

    private introduce(): void {
        const { match, round, parts } = this.game, { hole } = parts, messages = this.need(Messages);
        if (match.scoring === "points") return messages.showIntro("Driving range", "Practice", "Aim for the rings");
        if (match.scoring === "metres") return messages.showIntro(`Challenge ${match.turn + 1} of ${match.turns}`, hole.title, "The nearest to the flag");
        messages.showIntro(`${round.mode.turnName} ${hole.number}`, hole.title, `Par ${hole.par} · ${Math.round(hole.length)} m`);
    }

    override update(): void {
        if (this.game.stage === "menu") return;
        this.need(HoleBar).refresh();
        this.need(ClubPicker).refresh();
    }
}
