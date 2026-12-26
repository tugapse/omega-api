import { SceneEntity, UiButton } from "omega-game-engine";
import { Looks } from "./Looks";
import { share, UiKit } from "./UiKit";

/** A row of buttons with one of them chosen. */
export class Choice<T> {
    private readonly buttons: { value: T; entity: SceneEntity }[];

    constructor(kit: UiKit, parent: SceneEntity, label: string, options: { text: string; value: T }[], onPick: (value: T) => void) {
        const box = kit.stack(parent, label, { gap: 5, align: "stretch" });
        kit.text(box, label.toUpperCase(), Looks.body(11, Looks.INK.muted, { weight: 700, letterSpacing: 0.14 }));
        const row = kit.stack(box, "Options", { direction: "row", gap: 5 });
        this.buttons = options.map(({ text, value }) => ({
            value,
            entity: kit.button(row, text, () => {
                this.show(value);
                onPick(value);
            }, share, 13),
        }));
    }

    show(value: T): void {
        const { lime, dark, muted, line } = Looks.INK;
        for (const button of this.buttons) {
            const on = button.value === value, panel = UiKit.panelOf(button.entity);
            panel.color = Looks.color(on ? lime : dark, on ? 1 : 0.4);
            panel.borderColor = Looks.color(on ? lime : line);
            UiKit.labelOf(button.entity).color = Looks.color(on ? dark : muted);
        }
    }

    /** Whether an option can be picked. */
    allow(value: T, allowed: boolean): void {
        for (const button of this.buttons) if (button.value === value) button.entity.getBehaviour(UiButton)!.interactable = allowed;
    }
}
