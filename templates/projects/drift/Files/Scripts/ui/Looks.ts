import { Color, UiPanel, UiText } from "omega-game-engine";

/** The Omega Drift look: dark glass, orange and cyan. Sizes are CSS pixels. */
export class Looks {
    static readonly INK = {
        fg: "#f6f1ff", muted: "#b9b3cd", line: "#3b3352", dark: "#0c0918",
        orange: "#ff8a3d", cyan: "#2de2ff", pink: "#ff3ea5", gold: "#ffd23f", teal: "#26d9bf",
    } as const;

    /** A colour from '#rrggbb' and an opacity. */
    static color(hex: string, alpha = 1): Color {
        const n = parseInt(hex.slice(1), 16);
        return new Color((n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255, alpha);
    }

    /** Big letters: titles, numbers, buttons. */
    static display(size: number, ink: string, more: Partial<UiText> = {}): Partial<UiText> {
        return { size, color: Looks.color(ink), weight: 900, italic: true, align: "center", wrap: false, ...more };
    }

    /** Small print. */
    static body(size: number, ink: string, more: Partial<UiText> = {}): Partial<UiText> {
        return { size, color: Looks.color(ink), align: "center", wrap: false, ...more };
    }

    /** A neon glow round a text. */
    static glow(ink: string, alpha = 0.7): Partial<UiText> {
        return { shadow: true, shadowColor: Looks.color(ink, alpha), shadowOffset: { x: 0, y: 0 }, shadowBlur: 10 };
    }

    /** Dark behind a text over the game. */
    static readonly LIFTED: Partial<UiText> = { shadow: true, shadowColor: new Color(0, 0, 0, 0.85), shadowOffset: { x: 0, y: 1 }, shadowBlur: 4 };

    /** The dark glass behind chips and menus. */
    static glass(radius: number, border: string = Looks.INK.line): Partial<UiPanel> {
        return { color: Looks.color(Looks.INK.dark, 0.78), radius, border: 1, borderColor: Looks.color(border) };
    }
}
