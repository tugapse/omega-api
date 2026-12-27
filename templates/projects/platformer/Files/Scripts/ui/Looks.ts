import { Color, UiPanel, UiText } from "omega-game-engine";

/** The look of the interface: dark glass, teal and gold. */
export class Looks {
    static readonly INK = {
        fg: "#f6f1ff", muted: "#a9a3bd", line: "#3b3352", dark: "#0c0918", white: "#ffffff",
        teal: "#26d9bf", cyan: "#2de2ff", pink: "#ff3ea5", gold: "#ffd23f",
        meadow: "#74d24c", caves: "#b48cff", clouds: "#ffb88a",
    } as const;

    /** A colour from '#rrggbb' and an opacity. */
    static color(hex: string, alpha = 1): Color {
        const n = parseInt(hex.slice(1), 16);
        return new Color((n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255, alpha);
    }

    /** Big letters: titles, numbers, buttons. */
    static display(size: number, ink: string, more: Partial<UiText> = {}): Partial<UiText> {
        return Looks.body(size, ink, { weight: 900, ...more });
    }

    static body(size: number, ink: string, more: Partial<UiText> = {}): Partial<UiText> {
        return { size, color: Looks.color(ink), align: "center", wrap: false, ...more };
    }

    /** A neon glow around a text. */
    static glow(ink: string, alpha = 0.7): Partial<UiText> {
        return { shadow: true, shadowColor: Looks.color(ink, alpha), shadowOffset: { x: 0, y: 0 }, shadowBlur: 10 };
    }

    /** A dark edge for a text right over the level. */
    static get lifted(): Partial<UiText> {
        return { shadow: true, shadowColor: new Color(0, 0, 0, 0.9), shadowOffset: { x: 0, y: 1 }, shadowBlur: 3 };
    }

    /** The dark glass behind numbers and menus. A finger goes through it to the game. */
    static glass(radius: number, border: string = Looks.INK.line, alpha = 0.78): UiPanel {
        return Object.assign(new UiPanel(), {
            color: Looks.color(Looks.INK.dark, alpha), radius, border: 1, borderColor: Looks.color(border), blocksPointer: false,
        });
    }
}
