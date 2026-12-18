import type { DriveControls } from "../gameplay/DriveControls";
import { Ease } from "../core/Ease";
import { element } from "./Dom";

/** How far (px) a finger goes sideways for full lock; and down before it brakes, then to brake fully. */
const LOCK = 70, BRAKE_FROM = 25, BRAKE = 60;

/** The controls on a touch screen: steer on the left, the drift and the brake on the right. The car goes by itself. */
export class TouchWheel {
    private readonly root: HTMLElement;
    private readonly knob: HTMLElement;
    private finger: { id: number; x: number; y: number } | null = null;
    private steer = 0;
    private dragBrake = 0;
    private readonly held = { brake: new Set<number>(), drift: new Set<number>() };

    constructor(parent: HTMLElement, private readonly controls: DriveControls) {
        this.root = element("div", { class: "touch", parent });
        const area = element("div", { class: "wheel", parent: this.root });
        element("div", { class: "pad", text: "◀ ▶", parent: area });
        this.knob = element("div", { class: "knob", parent: area });
        area.addEventListener("pointerdown", (event) => {
            if (this.finger) return;
            area.setPointerCapture(event.pointerId);
            this.finger = { id: event.pointerId, x: event.clientX, y: event.clientY };
            const box = area.getBoundingClientRect();
            Object.assign(this.knob.style, { left: `${event.clientX - box.left}px`, top: `${event.clientY - box.top}px` });
            area.classList.add("down");
            this.turn(0, 0);
        });
        area.addEventListener("pointermove", (event) => {
            if (this.finger?.id === event.pointerId) this.turn(event.clientX - this.finger.x, event.clientY - this.finger.y);
        });
        for (const type of ["pointerup", "pointercancel"] as const) area.addEventListener(type, (event) => {
            if (this.finger?.id !== event.pointerId) return;
            this.finger = null;
            area.classList.remove("down");
            this.turn(0, 0);
        });
        this.button("brake", "Brake");
        this.button("drift", "DRIFT");
    }

    static get wanted(): boolean {
        return matchMedia("(pointer: coarse)").matches;
    }

    set visible(visible: boolean) {
        this.root.hidden = !visible;
        if (!visible) {
            this.finger = null;
            this.steer = this.dragBrake = 0;
            this.held.brake.clear();
            this.held.drift.clear();
        }
        this.apply();
    }

    private turn(dx: number, dy: number): void {
        this.steer = Ease.clamp(dx / LOCK, -1, 1);
        this.dragBrake = Ease.clamp((dy - BRAKE_FROM) / BRAKE);
        this.knob.style.setProperty("--turn", `${this.steer * LOCK}px`);
        this.apply();
    }

    private button(name: "brake" | "drift", text: string): void {
        const fingers = this.held[name], made = element("div", { class: `${name} display`, text, parent: this.root });
        const hold = (event: PointerEvent, down: boolean) => {
            if (down) {
                made.setPointerCapture(event.pointerId);
                fingers.add(event.pointerId);
            } else fingers.delete(event.pointerId);
            made.classList.toggle("down", fingers.size > 0);
            this.apply();
        };
        made.addEventListener("pointerdown", (event) => hold(event, true));
        for (const type of ["pointerup", "pointercancel"] as const) made.addEventListener(type, (event) => hold(event, false));
    }

    private apply(): void {
        const { brake, drift } = this.held;
        this.controls._touch = this.root.hidden ? null : { steer: this.steer, brake: Math.max(this.dragBrake, Number(brake.size > 0)), handbrake: drift.size > 0 };
    }
}
