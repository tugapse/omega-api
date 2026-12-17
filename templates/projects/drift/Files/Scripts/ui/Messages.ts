import { LIGHTS, lights, Race } from "../rules/race";
import { element } from "./Dom";

/** The start lights, and a few words in the middle of the screen for a moment. */
export class Messages {
    private readonly lamps: HTMLElement[];
    private readonly lightBox: HTMLElement;
    private readonly flashBox: HTMLElement;
    private left = 0;
    private next: { wait: number; text: string } | null = null;

    constructor(parent: HTMLElement) {
        this.lightBox = element("div", { class: "lights", parent });
        this.lamps = Array.from({ length: LIGHTS.count }, () => element("i", { parent: this.lightBox }));
        this.flashBox = element("div", { class: "flash display", parent });
        this.clear();
    }

    clear(): void {
        this.left = 0;
        this.next = null;
        this.lightBox.hidden = this.flashBox.hidden = true;
    }

    /** Shows something like: Lap *0:31.20* −0.40. */
    flash(before: string, strong: string, after = "", seconds = 2.2): void {
        this.flashBox.replaceChildren(before, element("b", { text: strong }), element("small", { text: after }));
        this.flashBox.hidden = false;
        this.left = seconds;
    }

    /** Shows something when what is there has gone. */
    then(text: string): void {
        this.next = { wait: this.left, text };
    }

    refresh(race: Race, dt: number): void {
        const { red, green } = lights(race);
        this.lightBox.hidden = race.phase !== "lights" && !green;
        this.lamps.forEach((lamp, i) => { lamp.className = green ? "green" : i < red ? "red" : ""; });
        if (this.left > 0 && (this.left -= dt) <= 0) this.flashBox.hidden = true;
        if (!this.next || (this.next.wait -= dt) > 0) return;
        const { text } = this.next;
        this.next = null;
        this.flash("", text, "", 1.6);
    }
}
