import { Car, forwardSpeed, speedOf } from "../rules/car";
import { element, write } from "./Dom";

/** The speedometer. */
export class DriveDial {
    private readonly root: HTMLElement;
    private readonly needle: HTMLElement;
    private readonly speed: HTMLElement;
    private readonly gear: HTMLElement;

    constructor(parent: HTMLElement) {
        this.root = element("div", { class: "dial", parent });
        this.needle = element("i", { parent: this.root });
        const read = element("div", { parent: this.root });
        this.speed = element("b", { class: "display", parent: read });
        element("small", { text: "km/h", parent: read });
        this.gear = element("span", { class: "display", parent: this.root });
    }

    set visible(visible: boolean) {
        this.root.hidden = !visible;
    }

    refresh(car: Car): void {
        const kmh = Math.round(speedOf(car) * 3.6);
        write(this.speed, String(kmh));
        write(this.gear, car.reversing ? "R" : kmh < 2 && forwardSpeed(car) < 0.5 ? "N" : "D");
        this.needle.style.transform = `rotate(${Math.round(-120 + 240 * Math.min(1, speedOf(car) / car.spec.top))}deg)`;
    }
}
