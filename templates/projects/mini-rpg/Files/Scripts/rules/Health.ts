/** A character's hearts, and the moment after a hit when it cannot be hurt again. Pure. */
export class Health {
    private _hearts: number;
    private _safeFor = 0;

    constructor(readonly maxHearts: number, private readonly _safeTime = 1) {
        this._hearts = maxHearts;
    }

    get hearts(): number { return this._hearts; }
    get dead(): boolean { return this._hearts <= 0; }
    /** Still safe after a hit (it blinks). */
    get safe(): boolean { return this._safeFor > 0; }

    /** Takes a hit. Returns false when it was safe (or already down) and nothing happened. */
    hurt(amount = 1): boolean {
        if (this.safe || this.dead) return false;
        this._hearts = Math.max(0, this._hearts - amount);
        this._safeFor = this._safeTime;
        return true;
    }

    heal(amount = 1): void {
        this._hearts = Math.min(this.maxHearts, this._hearts + amount);
    }

    /** Back to every heart, and not safe. */
    restore(): void {
        this._hearts = this.maxHearts;
        this._safeFor = 0;
    }

    step(dt: number): void {
        this._safeFor = Math.max(0, this._safeFor - dt);
    }
}
