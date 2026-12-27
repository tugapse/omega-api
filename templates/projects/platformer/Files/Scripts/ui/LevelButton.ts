import { SceneEntity, UiButton } from "omega-game-engine";
import type { LevelProgress } from "../rules/progress";
import { levelTitle } from "../rules/progress";
import { diamonds } from "./diamonds";
import { Looks } from "./Looks";
import { sides, UiKit } from "./UiKit";

export interface LevelEntry {
    name: string;
    progress: LevelProgress;
    /** It can be played. */
    open: boolean;
    /** The colour of its world. */
    ink: string;
}

/** A level on the map: its number, name, big coins and best score. */
export class LevelButton {
    readonly entity: SceneEntity;

    constructor(kit: UiKit, parent: SceneEntity, { name, progress, open, ink }: LevelEntry, play: () => void) {
        const { number, title } = levelTitle(name), { fg, gold, muted, line } = Looks.INK;
        const button = Object.assign(new UiButton(), { interactable: open });
        button.onClick.subscribe(play);
        const glass = Looks.glass(12, progress.done ? ink : line, 0.6);
        this.entity = kit.stack(parent, name, { direction: "row", gap: 9, padding: sides(11, 8) }, (rect) => { rect.fitHeight = true; }, glass, button);
        kit.text(this.entity, number, Looks.display(16, ink));
        const words = kit.stack(this.entity, "Words", { align: "start", gap: 1 }, (rect) => {
            rect.size.x = 0;
            rect.grow = 1;
            rect.fitHeight = true;
        });
        kit.text(words, title, Looks.body(14, fg, { weight: 700 }));
        const note = !open ? "Locked" : progress.best ? `Best: ${progress.best} points` : "New";
        kit.text(words, note, Looks.body(11, muted));
        kit.text(this.entity, diamonds(progress.big), Looks.body(14, gold));
    }
}
