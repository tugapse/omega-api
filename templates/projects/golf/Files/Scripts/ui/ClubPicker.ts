import type { GolfGame } from "../gameplay/GolfGame";
import { clubOf, MAX_PUTT, REACH } from "../rules/clubs";
import { element, write } from "./Dom";

/** The club in hand, how far it goes, and the buttons to change it. */
export class ClubPicker {
    private readonly root: HTMLElement;
    private readonly name: HTMLElement;
    private readonly reach: HTMLElement;

    constructor(parent: HTMLElement, private readonly game: GolfGame, change: (step: number) => void) {
        this.root = element("div", { class: "clubs", parent });
        element("button", { text: "‹", parent: this.root, attributes: { "aria-label": "Longer club" }, onClick: () => change(-1) });
        const club = element("div", { class: "club", parent: this.root });
        this.name = element("b", { class: "display", parent: club });
        this.reach = element("span", { parent: club });
        element("button", { text: "›", parent: this.root, attributes: { "aria-label": "Shorter club" }, onClick: () => change(1) });
    }

    set visible(visible: boolean) {
        this.root.hidden = !visible;
    }

    refresh(): void {
        const { club } = this.game.stance;
        write(this.name, clubOf(club).name);
        write(this.reach, club === "putter" ? `up to ${MAX_PUTT} m` : `${Math.round(REACH[club])} m`);
    }
}
