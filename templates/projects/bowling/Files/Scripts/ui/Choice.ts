import { ClassMetadata, ClassType, hidden, ScriptBehaviour, Signal, UiButton } from "omega-game-engine";
import { ButtonLight } from "./ButtonLight";
import { partsIn } from "../core/parts";

/** A row of buttons with one of them chosen. The first button is number 0. */
export class Choice extends ScriptBehaviour {
    static metadata: ClassMetadata = {
        name: "Choice", type: ClassType.EntityBehaviour, path: "Bowling/UI",
        description: "One of the buttons under this entity is always the chosen one.",
    };

    /** The player picked a button. */
    @hidden readonly onPick = new Signal<number>();

    protected override onStart(): void {
        this.buttons.forEach((button, i) => this.own(button.onClick.subscribe(() => {
            this.show(i);
            this.onPick.emit(i);
        })));
    }

    /** Lights a button and puts out the others. */
    show(chosen: number): void {
        partsIn(this.parent, ButtonLight).forEach((light, i) => { light.on = i === chosen; });
    }

    /** Whether a button can be picked. */
    allow(button: number, allowed: boolean): void {
        this.buttons[button].interactable = allowed;
    }

    private get buttons(): UiButton[] {
        return partsIn(this.parent, UiButton);
    }
}
