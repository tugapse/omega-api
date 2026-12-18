import { HeroControls, TouchButton } from "../hero/HeroControls";
import { element } from "./Dom";

const BUTTONS: [TouchButton, string][] = [["left", "◀"], ["right", "▶"], ["run", "B"], ["jump", "A"]];

/** The buttons on a touch screen. A finger may slide from one to the next without being lifted. */
export class TouchPad {
    private readonly _buttons = new Map<TouchButton, HTMLElement>();
    private readonly _fingers = new Map<number, TouchButton | null>();

    constructor(parent: HTMLElement, private readonly _controls: HeroControls) {
        for (const [button, text] of BUTTONS) {
            const made = element("div", { class: `touch ${button}`, text, parent });
            made.addEventListener("pointerdown", (event) => {
                event.preventDefault();
                made.setPointerCapture(event.pointerId);
                this.move(event);
            });
            made.addEventListener("pointermove", (event) => {
                if (this._fingers.has(event.pointerId)) this.move(event);
            });
            for (const type of ["pointerup", "pointercancel"] as const) made.addEventListener(type, (event) => this.lift(event));
            this._buttons.set(button, made);
        }
    }

    static get wanted(): boolean {
        return matchMedia("(pointer: coarse)").matches;
    }

    set visible(visible: boolean) {
        for (const button of this._buttons.values()) button.hidden = !visible;
        if (!visible) this._fingers.clear();
        this.apply();
    }

    private move(event: PointerEvent): void {
        const under = [...this._buttons].find(([, made]) => {
            const box = made.getBoundingClientRect();
            return event.clientX >= box.left && event.clientX <= box.right && event.clientY >= box.top && event.clientY <= box.bottom;
        });
        this._fingers.set(event.pointerId, under?.[0] ?? null);
        this.apply();
    }

    private lift(event: PointerEvent): void {
        this._fingers.delete(event.pointerId);
        this.apply();
    }

    private apply(): void {
        const held = new Set(this._fingers.values());
        for (const [button, made] of this._buttons) {
            this._controls.touch(button, held.has(button));
            made.classList.toggle("down", held.has(button));
        }
    }
}
