const NAMES: Record<number, string> = {
    [-3]: "Albatross!", [-2]: "Eagle!", [-1]: "Birdie!", 0: "Par", 1: "Bogey", 2: "Double bogey", 3: "Triple bogey",
};

/** What golfers call a score on a hole. */
export function scoreName(strokes: number, par: number): string {
    return strokes === 1 ? "Hole in one!" : NAMES[strokes - par] ?? `+${strokes - par}`;
}

/** "par", "+3" or "−2". */
export function formatToPar(difference: number): string {
    if (!difference) return "par";
    return difference > 0 ? `+${difference}` : `−${-difference}`;
}
