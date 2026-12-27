import { ClassMetadata, ClassType, Input, Resources, ScriptBehaviour } from "omega-game-engine";
import { Boss } from "../enemies/Boss";
import { LevelGame, LevelStage } from "../flow/LevelGame";
import { HeroControls } from "../hero/HeroControls";
import { Score } from "../hero/Score";
import { GoalFlag } from "../level/GoalFlag";
import { Level } from "../level/Level";
import { LevelEventType } from "../level/LevelEvent";
import { levelTitle } from "../rules/progress";
import { SideCamera } from "../view/SideCamera";
import { BossBar } from "./BossBar";
import { EndScreen } from "./EndScreen";
import { Messages } from "./Messages";
import { PauseScreen } from "./PauseScreen";
import { TopBar } from "./TopBar";
import { TouchPad } from "./TouchPad";
import { UiKit } from "./UiKit";

/** With buttons on screen the camera looks this much lower, in metres. */
const TOUCH_SHIFT = 1.4;

/** What is said about what happens. */
const WORDS: Partial<Record<LevelEventType, string>> = { checkpoint: "Checkpoint!", oneUp: "Extra life!", bossDown: "Well done!" };

/**
 * The interface over a level, made with the engine's UI when the game starts.
 * Each part is a class of its own in this folder. It follows the game's
 * signals, and changes the game only through its methods.
 */
export class LevelHud extends ScriptBehaviour {
    static metadata: ClassMetadata = {
        name: "LevelHud", type: ClassType.EntityBehaviour, path: "Platformer/HUD",
        description: "Lives, coins and points over the level, with the pause and the end.",
    };

    private _kit!: UiKit;
    private _bar!: TopBar;
    private _boss!: BossBar;
    private _messages!: Messages;
    private _pause!: PauseScreen;
    private _end!: EndScreen;
    private _touch: TouchPad | null = null;

    /** Built once every behaviour has started. */
    protected override onReady(): void {
        const game = this.need(LevelGame), kit = this._kit = new UiKit(this.scene);
        this.own(() => kit.removeAll());
        this.buildHud(game);
        this._pause = new PauseScreen(kit, game);
        this._end = new EndScreen(kit, game, this.need(Score), this.find(GoalFlag));
        if (TouchPad.wanted) this.buildTouch();
        this.own(game._changed.on((stage) => this.show(stage)));
        this.own(this.need(Level)._happened.on(({ type }) => this.say(type)));
        this.pauseWhenHidden(game);
        this.show(game.stage);
        this.welcome();
        (Resources.for().gl!.canvas as HTMLCanvasElement).focus({ preventScroll: true });
    }

    private get levelName(): { number: string; title: string } {
        return levelTitle(this.need(LevelGame).sceneName);
    }

    private buildHud(game: LevelGame): void {
        const hud = this._kit.canvas("Level HUD", 0), { number, title } = this.levelName;
        this._bar = new TopBar(this._kit, hud, `${number} ${title}`.trim(), () => game.pause());
        this._boss = new BossBar(this._kit, hud);
        this._messages = new Messages(this._kit, hud);
    }

    private buildTouch(): void {
        this._touch = new TouchPad(this._kit, this.need(HeroControls));
        this.need(SideCamera)._touchShift = TOUCH_SHIFT;
    }

    private pauseWhenHidden(game: LevelGame): void {
        const hide = () => { if (document.hidden) game.pause(); };
        document.addEventListener("visibilitychange", hide);
        this.own(() => document.removeEventListener("visibilitychange", hide));
    }

    /** The name of the level, when it begins. */
    private welcome(): void {
        const { number, title } = this.levelName;
        void this._messages.flash(title, number && `Level ${number}`, 1.6);
    }

    private say(type: LevelEventType): void {
        const words = WORDS[type];
        if (words) void this._messages.flash(words);
    }

    private show(stage: LevelStage): void {
        this._pause.visible = stage === "pause";
        if (stage === "done" || stage === "over") this._end.show(stage === "done");
        else this._end.visible = false;
        if (stage === "pause" || stage === "over") this._messages.clear();
        if (this._touch) this._touch.visible = stage === "play";
    }

    override update(_dt: number): void {
        const game = this.need(LevelGame);
        this._kit.fitScreen();
        this._bar.arrange();
        this._bar.refresh(this.need(Score));
        this._boss.refresh(this.find(Boss));
        this._pause.fitScreen();
        this._end.fitScreen();
        if (!Input.isActionPressed("pause")) return;
        if (game.stage === "pause") game.resume();
        else game.pause();
    }
}
