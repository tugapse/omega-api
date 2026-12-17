import { Resources } from "omega-game-engine";
import { element } from "./Dom";

const BASE_STYLE = `
:host { all: initial; }
* { box-sizing: border-box; }
.layer { position: absolute; inset: 0; overflow: hidden; container-type: size; user-select: none; -webkit-user-select: none; }
button { font: inherit; color: inherit; cursor: pointer; pointer-events: auto; }
[hidden] { display: none !important; }
`;

/**
 * A layer of HTML over the game view. It lives in a shadow root, so the styles
 * of the page (the editor, or the site the game is on) stay out of it, and its
 * own stay in. Clicks go through to the game except on what asks for
 * `pointer-events: auto`.
 */
export class HudLayer {
    /** Where the game puts its elements. */
    readonly root: HTMLElement;
    readonly canvas: HTMLCanvasElement;
    private readonly _host: HTMLElement;

    constructor(style: string) {
        this.canvas = Resources.for().gl!.canvas as HTMLCanvasElement;
        this._host = element("div", { style: "position:absolute;pointer-events:none;z-index:1" });
        const shadow = this._host.attachShadow({ mode: "open" });
        element("style", { text: BASE_STYLE + style, parent: shadow });
        this.root = element("div", { class: "layer", parent: shadow });
        // Typing a name must not also be a shortcut of the page.
        for (const type of ["keydown", "keyup", "pointerdown", "wheel"]) {
            this._host.addEventListener(type, (event) => event.stopPropagation());
        }
        this._host.addEventListener("click", () => this.focusGame());
        this.canvas.parentElement!.append(this._host);
        this.place();
        this.focusGame();
    }

    /** Keeps the layer on the game view; call it every frame. */
    place(): void {
        const { offsetLeft, offsetTop, offsetWidth, offsetHeight } = this.canvas;
        const box = `${offsetLeft}px,${offsetTop}px,${offsetWidth}px,${offsetHeight}px`;
        if (this._host.dataset["box"] === box) return;
        this._host.dataset["box"] = box;
        Object.assign(this._host.style, {
            left: `${offsetLeft}px`, top: `${offsetTop}px`, width: `${offsetWidth}px`, height: `${offsetHeight}px`,
        });
    }

    /** Gives the keyboard back to the game, unless someone is typing. */
    focusGame(): void {
        const active = (this._host.shadowRoot as ShadowRoot).activeElement;
        if (!(active instanceof HTMLInputElement)) this.canvas.focus({ preventScroll: true });
    }

    remove(): void {
        this._host.remove();
    }
}
