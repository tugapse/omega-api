import { Color, UiPanel, UiText } from "omega-game-engine";

/** A sunny neon look: dark glass, lime and cyan. */
export class Looks {
    static readonly INK = {
        fg: "#f6f1ff", muted: "#a9a3bd", line: "#3b3352", dark: "#0c0918", white: "#ffffff",
        orange: "#ff8a1f", cyan: "#2de2ff", pink: "#ff3ea5", gold: "#ffd23f", lime: "#9dff3f",
    } as const;

    /** A colour from '#rrggbb' and an opacity. */
    static color(hex: string, alpha = 1): Color {
        const n = parseInt(hex.slice(1), 16);
        return new Color((n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255, alpha);
    }

    /** Big slanted letters: titles, numbers, buttons. */
    static display(size: number, ink: string, more: Partial<UiText> = {}): Partial<UiText> {
        return Looks.body(size, ink, { weight: 900, italic: true, ...more });
    }

    static body(size: number, ink: string, more: Partial<UiText> = {}): Partial<UiText> {
        return { size, color: Looks.color(ink), align: "center", wrap: false, ...more };
    }

    /** A neon glow around a text. */
    static glow(ink: string, alpha = 0.7): Partial<UiText> {
        return { shadow: true, shadowColor: Looks.color(ink, alpha), shadowOffset: { x: 0, y: 0 }, shadowBlur: 10 };
    }

    /** A dark edge for a text right over the course. */
    static get lifted(): Partial<UiText> {
        return { shadow: true, shadowColor: new Color(0, 0, 0, 0.9), shadowOffset: { x: 0, y: 1 }, shadowBlur: 3 };
    }

    /** The dark glass behind numbers and menus. Drags go through it to the course. */
    static glass(radius: number, border: string = Looks.INK.line, alpha = 0.78): UiPanel {
        return Object.assign(new UiPanel(), {
            color: Looks.color(Looks.INK.dark, alpha), radius, border: 1, borderColor: Looks.color(border), blocksPointer: false,
        });
    }
}
