/** One line, and who says it. */
export interface Line {
    speaker: string;
    text: string;
}

/** The lines being said, one at a time. Pure. */
export class Dialogue {
    private _lines: Line[] = [];

    /** The line on show, or null when nobody speaks. */
    get current(): Line | null {
        return this._lines[0] ?? null;
    }

    get open(): boolean {
        return this._lines.length > 0;
    }

    /** How many lines are left after this one. */
    get more(): number {
        return Math.max(0, this._lines.length - 1);
    }

    say(speaker: string, texts: string[]): void {
        this._lines.push(...texts.map((text) => ({ speaker, text })));
    }

    /** Goes to the next line; returns false when the dialogue is over. */
    next(): boolean {
        this._lines.shift();
        return this.open;
    }
}
