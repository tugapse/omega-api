import { SceneEntity } from "omega-game-engine";
import { Looks } from "./Looks";
import { UiKit } from "./UiKit";

/** One option of a choice. */
export interface Option<T> {
    text: string;
    value: T;
}

/** A row of buttons with one of them chosen. */
export class Choice<T> {
    private readonly buttons: { option: Option<T>; entity: SceneEntity }[] = [];

    constructor(kit: UiKit, parent: SceneEntity, label: string, options: Option<T>[], onPick: (value: T) => void) {
        kit.text(parent, label, Looks.body(12, Looks.INK.muted, { align: "left" }));
        const row = kit.stack(parent, label, { direction: "row", gap: 8 });
        for (const option of options) {
            const entity = kit.button(row, option.text, () => {
                this.show(option.value);
                onPick(option.value);
            });
            this.buttons.push({ option, entity });
        }
    }

    /** Lights the chosen option. */
    show(value: T): void {
        const ink = Looks.INK;
        for (const { option, entity } of this.buttons) {
            const on = option.value === value;
            UiKit.panelOf(entity).borderColor = Looks.color(on ? ink.cyan : ink.line);
            UiKit.labelOf(entity).color = Looks.color(on ? ink.cyan : ink.fg);
        }
    }
}
