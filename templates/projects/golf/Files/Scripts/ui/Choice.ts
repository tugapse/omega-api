import { element } from "./Dom";

/** A row of buttons with one of them chosen. */
export class Choice<T> {
    readonly root: HTMLElement;
    private readonly buttons: HTMLButtonElement[];

    constructor(parent: HTMLElement, label: string, private readonly options: { text: string; value: T }[], onPick: (value: T) => void) {
        element("span", { class: "label", text: label, parent });
        this.root = element("div", { class: "choice", parent });
        this.buttons = options.map(({ text, value }) => element("button", {
            text, parent: this.root,
            onClick: () => {
                this.show(value);
                onPick(value);
            },
        }));
    }

    show(value: T): void {
        this.buttons.forEach((button, i) => button.classList.toggle("on", this.options[i].value === value));
    }

    /** Whether an option can be picked. */
    allow(value: T, allowed: boolean): void {
        this.buttons.forEach((button, i) => { if (this.options[i].value === value) button.disabled = !allowed; });
    }
}
