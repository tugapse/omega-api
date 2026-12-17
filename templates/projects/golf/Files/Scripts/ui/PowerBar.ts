import { ClubId, MAX_PUTT, MIN_POWER } from "../rules/clubs";
import { element, write } from "./Dom";

/** How far back the club is. */
export class PowerBar {
    private readonly root: HTMLElement;
    private readonly fill: HTMLElement;
    private readonly label: HTMLElement;

    constructor(parent: HTMLElement) {
        this.root = element("div", { class: "power", parent });
        this.label = element("span", { class: "display", parent: this.root });
        this.fill = element("i", { parent: element("div", { parent: this.root }) });
        this.show(null, "driver");
    }

    show(power: number | null, club: ClubId): void {
        this.root.classList.toggle("show", power !== null);
        if (power === null) return;
        this.fill.style.height = `${Math.round(power * 100)}%`;
        write(this.label, club === "putter" ? `${(Math.max(MIN_POWER, power) * MAX_PUTT).toFixed(1)} m` : `${Math.round(power * 100)}%`);
    }
}
