import type { Outcome } from "../rules/outcome";
import { element, write } from "./Dom";

const HINTS = [["↔", "drag to aim"], ["↓", "drag down for power"], ["↑", "flick up to hit"], ["↗", "slant it to curve"]];

/** The words in the middle and bottom of the screen: the hole, the results, the turns and the controls. */
export class Messages {
    private readonly result: HTMLElement;
    private readonly title: HTMLElement;
    private readonly note: HTMLElement;
    private readonly intro: HTMLElement;
    private readonly banner: HTMLElement;
    private readonly hint: HTMLElement;

    constructor(parent: HTMLElement) {
        this.result = element("div", { class: "middle result display", parent });
        this.title = element("div", { parent: this.result });
        this.note = element("small", { parent: this.result });
        this.intro = element("div", { class: "middle intro display", parent });
        this.banner = element("div", { class: "middle banner display", parent });
        this.hint = element("div", { class: "middle hint", parent });
        for (const [icon, text] of HINTS) {
            const pill = element("span", { class: "pill", parent: this.hint });
            element("b", { text: icon, parent: pill });
            pill.append(text);
        }
    }

    showResult({ title, note, joy }: Outcome): void {
        write(this.title, title);
        write(this.note, note);
        this.result.classList.toggle("great", joy > 1);
        this.result.classList.add("show");
    }

    hideResult(): void {
        this.result.classList.remove("show");
    }

    showIntro(over: string, title: string, under: string): void {
        this.intro.replaceChildren(element("small", { text: over }), title, element("small", { text: under }));
    }

    set introVisible(visible: boolean) {
        this.intro.classList.toggle("show", visible);
    }

    announce(text: string, color: string): void {
        write(this.banner, text);
        this.banner.style.setProperty("--player", color);
        this.banner.classList.remove("show");
        void this.banner.offsetWidth; // so the animation starts again
        this.banner.classList.add("show");
    }

    set hintVisible(visible: boolean) {
        this.hint.hidden = !visible;
    }
}
