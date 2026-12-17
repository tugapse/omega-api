import { LevelGame, LevelStage } from "../flow/LevelGame";
import { Score } from "../hero/Score";
import { GoalFlag } from "../level/GoalFlag";
import { element } from "./Dom";
import { soundSwitches } from "./SoundSwitches";
import { diamonds } from "./style";

type Action = [text: string, run: () => void];

/** The panel over the level: paused, finished, or out of lives. */
export class Panels {
    private readonly _root: HTMLElement;

    constructor(parent: HTMLElement, private readonly _game: LevelGame, private readonly _score: Score, private readonly _flag: GoalFlag | undefined) {
        this._root = element("div", { class: "screen", parent });
        this._root.hidden = true;
    }

    show(stage: LevelStage): void {
        this._root.replaceChildren();
        this._root.hidden = !["pause", "done", "over"].includes(stage);
        const game = this._game, retry: Action = ["Start again", () => game.begin(true)], map: Action = ["Map", () => game.openMap()];
        if (stage === "pause") soundSwitches(this.panel("Paused", "", ["Continue", () => game.resume()], retry, map));
        if (stage === "over") this.panel("Game over", this.points, retry, map);
        if (stage !== "done") return;
        const onward: Action = game.next ? ["Next level", () => game.openNext()] : map;
        const panel = this.panel(game.next ? "Level complete!" : "The end!", this.points, onward, retry);
        const notes = element("div");
        element("p", { text: `Flag: +${this._flag?._points ?? 0}`, parent: notes });
        element("p", { class: "found", text: diamonds(this._score._big), parent: notes });
        panel.insertBefore(notes, panel.querySelector(".actions"));
    }

    private get points(): string {
        return `${this._score._points} points`;
    }

    private panel(title: string, points: string, ...actions: Action[]): HTMLElement {
        const panel = element("div", { class: "panel", parent: this._root });
        element("h2", { class: "display", text: title, parent: panel });
        if (points) element("div", { class: "points display", text: points, parent: panel });
        const row = element("div", { class: "actions", parent: panel });
        actions.forEach(([text, onClick], i) => element("button", { class: i === 0 ? "main" : "", text, parent: row, onClick }));
        return panel;
    }

    /** What the Enter key does: the first button. */
    confirm(): void {
        this._root.querySelector<HTMLButtonElement>(".main")?.click();
    }
}
