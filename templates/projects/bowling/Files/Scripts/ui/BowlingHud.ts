import { ClassMetadata, ClassType, entity, header, range, Resources, SceneEntity, ScriptBehaviour, tooltip, UiButton } from "omega-game-engine";
import { part } from "../core/parts";
import { Save } from "../core/Save";
import { StageName } from "../flow/Stage";
import { BowlingGame } from "../gameplay/BowlingGame";
import { Messages } from "./Messages";
import { Scoreboard } from "./Scoreboard";

/** The stages with the numbers of the throw on the screen. */
const THROWN: readonly StageName[] = ["approach", "roll", "settle", "result"];

/**
 * Shows each part of the interface at its time. The parts are entities of the
 * prefab "HUD", each with a script of its own. It follows the match's signals
 * and never changes the match but through its methods.
 */
export class BowlingHud extends ScriptBehaviour {
    static metadata: ClassMetadata = {
        name: "BowlingHud", type: ClassType.EntityBehaviour, path: "Bowling/UI",
        description: "Shows the scoreboard and the messages when the game needs them.",
    };

    @tooltip("The controls are explained until this many balls were thrown on this device.")
    @range(0, 20, 1)
    hintThrows = 4;

    @header("Buttons")
    @entity(UiButton)
    pauseButton: SceneEntity | null = null;

    private readonly _save = new Save("omega-bowling");

    protected override onReady(): void {
        const game = this.game, scoreboard = this.need(Scoreboard), messages = this.need(Messages);
        this.own(part(this.pauseButton, UiButton).onClick.subscribe(() => game.setPaused(true)));

        this.own(game.onStage.on((stage) => this.showStage(stage)));
        this.own(game.onScore.on(() => scoreboard.showScore()));
        this.own(game.onPins.on(() => scoreboard.showPins()));
        this.own(game.onResult.on((result) => messages.showResult(result)));
        this.own(game.onAnnounce.on((text) => messages.announce(text, game.parts.colors.of(game.match.current))));
        this.own(game.onThrow.on((thrown) => {
            messages.showThrow(thrown);
            if (!game.player.cpu) this._save.set("throws", this.throws + 1);
        }));
        this.showStage(game.stage);
        // The keys work from the start, without a click on the game.
        (Resources.for().gl!.canvas as HTMLCanvasElement).focus({ preventScroll: true });
    }

    private get game(): BowlingGame {
        return this.need(BowlingGame);
    }

    /** The balls thrown on this device so far. */
    private get throws(): number {
        return this._save.get("throws", 0);
    }

    private showStage(stage: StageName): void {
        const scoreboard = this.need(Scoreboard), messages = this.need(Messages);
        const isPlaying = stage !== "menu" && stage !== "over", isAiming = stage === "aim";

        this.pauseButton!.active = isPlaying;
        scoreboard.visible = stage !== "menu";
        if (isAiming) scoreboard.showTurn();

        messages.thrownVisible = THROWN.includes(stage);
        messages.replayVisible = stage === "replay";
        messages.hintVisible = isAiming && !this.game.player.cpu && this.throws < this.hintThrows;
        if (stage !== "result") messages.hideResult();
    }
}
