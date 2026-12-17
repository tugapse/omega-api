import { RollResult } from "../rules/results";
import { describeThrow, ThrowParams } from "../rules/throwing";
import { element, write } from "./Dom";

const HINTS = [["↔", "drag to move"], ["•", "tap the lane to aim"], ["↑", "swipe up to bowl"], ["↶", "curve it for spin"]];

/** The words in the middle and bottom of the screen: results, turns, the throw and the controls. */
export class Messages {
    private readonly result: HTMLElement;
    private readonly title: HTMLElement;
    private readonly notes: HTMLElement;
    private readonly banner: HTMLElement;
    private readonly replay: HTMLElement;
    private readonly thrown: HTMLElement;
    private readonly hint: HTMLElement;

    constructor(parent: HTMLElement) {
        this.result = element("div", { class: "middle result display", parent });
        this.title = element("div", { parent: this.result });
        this.notes = element("div", { parent: this.result });
        this.banner = element("div", { class: "middle banner display", parent });
        this.replay = element("div", { class: "middle replay display", text: "REPLAY", parent });
        this.thrown = element("div", { class: "middle thrown", parent });
        element("span", { class: "pill", parent: this.thrown });
        this.hint = element("div", { class: "middle hint", parent });
        for (const [icon, text] of HINTS) {
            const pill = element("span", { class: "pill", parent: this.hint });
            element("b", { text: icon, parent: pill });
            pill.append(text);
        }
    }

    showResult(result: RollResult): void {
        write(this.title, result.title);
        this.notes.replaceChildren(...result.notes.map((text) => element("small", { text })));
        this.result.classList.toggle("great", result.strike || result.spare);
        this.result.classList.add("show");
    }

    hideResult(): void {
        this.result.classList.remove("show");
    }

    announce(text: string, color: string): void {
        write(this.banner, text);
        this.banner.style.setProperty("--player", color);
        this.banner.classList.remove("show");
        void this.banner.offsetWidth; // so the animation starts again
        this.banner.classList.add("show");
    }

    showThrow(thrown: ThrowParams): void {
        write(this.thrown.firstElementChild as HTMLElement, describeThrow(thrown));
    }

    set thrownVisible(visible: boolean) {
        this.thrown.hidden = !visible;
    }

    set replayVisible(visible: boolean) {
        this.replay.hidden = !visible;
    }

    set hintVisible(visible: boolean) {
        this.hint.hidden = !visible;
    }
}
