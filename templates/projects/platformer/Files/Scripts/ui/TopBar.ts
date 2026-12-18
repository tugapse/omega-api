import { Boss } from "../enemies/Boss";
import { Score } from "../hero/Score";
import { element, write } from "./Dom";
import { diamonds } from "./style";

/** Under this many seconds the clock turns pink. */
const HURRY = 60;

/** The chips at the top: level, lives, coins, boss, points and time. */
export class TopBar {
    private readonly _root: HTMLElement;
    private readonly _lives: HTMLElement;
    private readonly _coins: HTMLElement;
    private readonly _big: HTMLElement;
    private readonly _boss: HTMLElement;
    private readonly _bossHits: HTMLElement;
    private readonly _points: HTMLElement;
    private readonly _time: HTMLElement;

    constructor(parent: HTMLElement, title: string, pause: () => void) {
        this._root = element("div", { class: "top", parent });
        const left = element("div", { class: "group", parent: this._root }), right = element("div", { class: "group", parent: this._root });
        element("button", { class: "chip", text: "❚❚", parent: left, attributes: { "aria-label": "Pause" }, onClick: pause });
        element("span", { class: "chip name", text: title, parent: left });
        this._lives = element("span", { class: "chip lives", parent: left });
        this._coins = element("span", { class: "chip coins", parent: left });
        this._big = element("span", { class: "chip big", parent: left });
        this._boss = element("span", { class: "chip boss", parent: right });
        element("span", { parent: this._boss });
        this._bossHits = element("i", { parent: this._boss });
        this._points = element("span", { class: "chip", parent: right });
        this._time = element("span", { class: "chip time", parent: right });
    }

    set visible(visible: boolean) {
        this._root.hidden = !visible;
    }

    show(score: Score, boss: Boss | undefined): void {
        write(this._lives, `♥ ${score.lives}`);
        write(this._coins, `● ${score._coins}`);
        write(this._big, diamonds(score._big));
        write(this._points, String(score._points).padStart(6, "0"));
        const seconds = Math.ceil(score.secondsLeft);
        write(this._time, `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`);
        this._time.classList.toggle("hurry", seconds < HURRY);
        this._boss.hidden = !boss?.fighting;
        if (!boss?.fighting) return;
        write(this._boss.firstElementChild as HTMLElement, `${boss.title} `);
        write(this._bossHits, "♥".repeat(boss._state.hits));
    }
}
