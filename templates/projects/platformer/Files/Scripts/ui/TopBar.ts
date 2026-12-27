import { SceneEntity, UiLayout, UiText } from "omega-game-engine";
import type { Score } from "../hero/Score";
import { diamonds } from "./diamonds";
import { Looks } from "./Looks";
import { fit, UiKit } from "./UiKit";

/** Under this many seconds the clock turns pink. */
const HURRY = 60;
/** A screen narrower than this puts the chips one under the other. */
const NARROW = 640;

/** The chips at the top: level, lives, coins, big coins, points and time. */
export class TopBar {
    private readonly left: SceneEntity;
    private readonly right: SceneEntity;
    private readonly lives: UiText;
    private readonly coins: UiText;
    private readonly big: UiText;
    private readonly points: UiText;
    private readonly time: UiText;

    constructor(private readonly kit: UiKit, parent: SceneEntity, title: string, pause: () => void) {
        const { cyan, pink, gold, fg } = Looks.INK;
        [this.left, this.right] = (["top-left", "top-right"] as const).map((corner) => kit.stack(parent, corner, { gap: 6 }, (rect) => {
            fit(rect);
            // The pause button makes the left row taller.
            rect.anchorTo(corner, { x: 14, y: corner === "top-left" ? 10 : 13 });
        }));
        const button = kit.roundButton(this.left, "II", 34, pause);
        UiKit.labelOf(button).size = 13;
        this.chip(this.left, "Level", cyan).text = title;
        this.lives = this.chip(this.left, "Lives", pink);
        this.coins = this.chip(this.left, "Coins", gold);
        this.big = this.chip(this.left, "Big coins", gold);
        this.points = this.chip(this.right, "Points", fg);
        this.time = this.chip(this.right, "Time", gold);
    }

    private chip(parent: SceneEntity, name: string, ink: string): UiText {
        return this.kit.text(this.kit.chip(parent, name), "", Looks.body(14, ink, { weight: 700 }));
    }

    /** In a row, or in a column on a narrow screen; call it every frame. */
    arrange(): void {
        const narrow = this.kit.width < NARROW;
        for (const group of [this.left, this.right]) {
            const layout = group.getBehaviour(UiLayout)!;
            layout.direction = narrow ? "column" : "row";
            layout.align = narrow ? (group === this.left ? "start" : "end") : "center";
        }
    }

    refresh(score: Score): void {
        this.lives.text = `♥ ${score.lives}`;
        this.coins.text = `● ${score._coins}`;
        this.big.text = diamonds(score._big);
        this.points.text = String(score._points).padStart(6, "0");
        const seconds = Math.ceil(score.secondsLeft), hurry = seconds < HURRY;
        this.time.text = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
        this.time.color = Looks.color(hurry ? Looks.INK.pink : Looks.INK.gold);
    }
}
