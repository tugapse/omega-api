import { ClassMetadata, ClassType, entity, header, Input, Resources, SceneEntity, ScriptBehaviour, tooltip, UiButton, unit } from "omega-game-engine";
import { LevelGame, LevelStage } from "../flow/LevelGame";
import { Level } from "../level/Level";
import { LevelEventType } from "../level/LevelEvent";
import { levelTitle } from "../rules/progress";
import { SideCamera } from "../view/SideCamera";
import { Messages } from "./Messages";
import { part } from "./parts";
import { TouchPad } from "./TouchPad";

/** What is said about what happens. */
const WORDS: Partial<Record<LevelEventType, string>> = { checkpoint: "Checkpoint!", oneUp: "Extra life!", bossDown: "Well done!" };

/**
 * Shows the interface over a level when it is needed, and pauses the game. The
 * parts are entities of the prefab "HUD", each with a script of its own.
 */
export class LevelHud extends ScriptBehaviour {
    static metadata: ClassMetadata = {
        name: "LevelHud", type: ClassType.EntityBehaviour, path: "Platformer/UI",
        description: "Says what happens in the level, and pauses it.",
    };

    @header("Buttons")
    @entity(UiButton) pauseButton: SceneEntity | null = null;

    @header("Touch screen")
    @tooltip("With buttons on the screen, the camera looks this much lower.")
    @unit("m")
    lookLower = 1.4;

    protected override onReady(): void {
        const game = this.need(LevelGame);
        this.own(part(this.pauseButton, UiButton).onClick.subscribe(() => game.pause()));
        this.own(game._changed.on((stage) => this.show(stage)));
        this.own(this.need(Level)._happened.on(({ type }) => this.say(type)));
        this.pauseWhenHidden(game);
        if (TouchPad.wanted) this.need(SideCamera)._touchShift = this.lookLower;
        this.show(game.stage);
        this.welcome(game);
        (Resources.for().gl!.canvas as HTMLCanvasElement).focus({ preventScroll: true });
    }

    /** The player went to another tab. */
    private pauseWhenHidden(game: LevelGame): void {
        const hide = () => { if (document.hidden) game.pause(); };
        document.addEventListener("visibilitychange", hide);
        this.own(() => document.removeEventListener("visibilitychange", hide));
    }

    /** The name of the level, when it begins. */
    private welcome(game: LevelGame): void {
        const { number, title } = levelTitle(game.sceneName);
        void this.need(Messages).flash(title, number && `Level ${number}`, 1.6);
    }

    private say(type: LevelEventType): void {
        const words = WORDS[type];
        if (words) void this.need(Messages).flash(words);
    }

    private show(stage: LevelStage): void {
        if (stage === "pause" || stage === "over") this.need(Messages).clear();
        this.need(TouchPad).visible = TouchPad.wanted && stage === "play";
    }

    override update(): void {
        if (!Input.isActionPressed("pause")) return;
        const game = this.need(LevelGame);
        if (game.stage === "pause") game.resume();
        else game.pause();
    }
}
