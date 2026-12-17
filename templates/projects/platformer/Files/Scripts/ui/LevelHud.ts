import { ClassMetadata, ClassType } from "omega-game-engine";
import { Keys } from "../core/Keys";
import { Boss } from "../enemies/Boss";
import { LevelGame, LevelStage } from "../flow/LevelGame";
import { readPad } from "../hero/gamepad";
import { HeroControls } from "../hero/HeroControls";
import { Score } from "../hero/Score";
import { GoalFlag } from "../level/GoalFlag";
import { levelTitle } from "../rules/progress";
import { SideCamera } from "../view/SideCamera";
import { HudBehaviour } from "./HudBehaviour";
import { HudLayer } from "./HudLayer";
import { Panels } from "./Panels";
import { STYLE } from "./style";
import { TopBar } from "./TopBar";
import { TouchPad } from "./TouchPad";

/** With buttons on screen the camera looks this much lower, in metres. */
const TOUCH_SHIFT = 1.4;

/** The bar, the panels and the touch buttons over a level. */
export class LevelHud extends HudBehaviour {
    static metadata: ClassMetadata = {
        name: "LevelHud", type: ClassType.EntityBehaviour, path: "Platformer/HUD",
        description: "Lives, coins and points over the level, with the pause and the end.",
    };

    protected readonly _style = STYLE;
    private readonly _keys = new Keys();
    private _bar!: TopBar;
    private _panels!: Panels;
    private _touch: TouchPad | null = null;
    private _startHeld = false;

    constructor() {
        super("LevelHud");
    }

    protected build({ root }: HudLayer): void {
        const game = this.need(LevelGame), { number, title } = levelTitle(game.sceneName);
        this._bar = new TopBar(root, `${number} ${title}`.trim(), () => game.pause());
        if (TouchPad.wanted) {
            this._touch = new TouchPad(root, this.need(HeroControls));
            this.need(SideCamera)._touchShift = TOUCH_SHIFT;
        }
        this._panels = new Panels(root, game, this.need(Score), this.find(GoalFlag));
        this.own(game._changed.on((stage) => this.show(stage)));
        const hide = () => {
            if (document.hidden) game.pause();
        };
        document.addEventListener("visibilitychange", hide);
        this.own(() => document.removeEventListener("visibilitychange", hide));
        this.show(game.stage);
    }

    private show(stage: LevelStage): void {
        this._panels.show(stage);
        if (this._touch) this._touch.visible = stage === "play";
    }

    protected override onUpdate(dt: number): void {
        super.onUpdate(dt);
        const game = this.need(LevelGame);
        this._bar.show(this.need(Score), this.find(Boss));
        const start = readPad().start, startPressed = start && !this._startHeld;
        this._startHeld = start;
        if (this._keys.pressed("Escape", "p", "P") || startPressed) {
            if (game.stage === "pause") game.resume();
            else game.pause();
        }
        if (this._keys.pressed("Enter")) this._panels.confirm();
    }
}
