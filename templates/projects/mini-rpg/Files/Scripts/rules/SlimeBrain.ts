/** What a slime wants to do: a direction (unit length, or zero) and how fast. */
export interface SlimeIntent {
    x: number;
    y: number;
    speed: number;
    chasing: boolean;
}

export interface SlimeSenses {
    /** From the slime to the hero. */
    toHeroX: number;
    toHeroY: number;
    /** From the slime to where it was put: it does not stray too far. */
    toHomeX: number;
    toHomeY: number;
}

export interface SlimeTraits {
    sight: number;
    giveUp: number;
    wanderSpeed: number;
    chaseSpeed: number;
    /** How far from home it wanders. */
    roam: number;
}

export const SLIME: SlimeTraits = { sight: 4.5, giveUp: 7, wanderSpeed: 0.8, chaseSpeed: 1.9, roam: 3 };

/**
 * A slime's mind: it hops about near home, chases the hero who comes within
 * sight, and gives up when the hero gets far away. `random` gives numbers in
 * [0, 1), so tests can give their own. Pure.
 */
export class SlimeBrain {
    private _chasing = false;
    private _wander: [number, number] = [0, 0];
    private _wanderFor = 0;

    constructor(private readonly _traits: SlimeTraits = SLIME, private readonly _random: () => number = Math.random) { }

    think(senses: SlimeSenses, dt: number): SlimeIntent {
        const t = this._traits;
        const heroDistance = Math.hypot(senses.toHeroX, senses.toHeroY);
        if (!this._chasing && heroDistance <= t.sight) this._chasing = true;
        else if (this._chasing && heroDistance > t.giveUp) this._chasing = false;
        if (this._chasing && heroDistance > 0.01) {
            return { x: senses.toHeroX / heroDistance, y: senses.toHeroY / heroDistance, speed: t.chaseSpeed, chasing: true };
        }
        this._wanderFor -= dt;
        if (this._wanderFor <= 0) {
            this._wanderFor = 0.8 + this._random() * 1.6;
            const homeDistance = Math.hypot(senses.toHomeX, senses.toHomeY);
            if (homeDistance > t.roam) this._wander = [senses.toHomeX / homeDistance, senses.toHomeY / homeDistance];
            else if (this._random() < 0.35) this._wander = [0, 0];
            else { const a = this._random() * Math.PI * 2; this._wander = [Math.cos(a), Math.sin(a)]; }
        }
        return { x: this._wander[0], y: this._wander[1], speed: t.wanderSpeed, chasing: false };
    }
}
