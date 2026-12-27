import { Vec3 } from "../core/Vec";
import { LevelEventType } from "../level/LevelEvent";

/** The particle systems of the prefab "Effects", by the names of their entities. */
export type EffectName = "Dust" | "Stars" | "Gold" | "Ring" | "Bricks" | "Slime" | "Embers" | "Confetti" | "Fireworks";

export interface Effect {
    name: EffectName;
    count: number;
    /** Starts this much higher than where it happened. */
    lift?: number;
    /** Times the system's colour. */
    tint?: Vec3;
    /** Metres a second they have besides their own. */
    push?: Vec3;
}

const TEAL: Vec3 = [0.15, 0.95, 0.8], GOLD: Vec3 = [1, 0.8, 0.2], PINK: Vec3 = [1, 0.3, 0.6], VIOLET: Vec3 = [0.65, 0.45, 1], WHITE: Vec3 = [1, 1, 1];

/** Paper of every colour, `count` pieces of each. */
const party = (count: number, lift: number): Effect[] => [TEAL, GOLD, PINK, VIOLET].map((tint) => ({ name: "Confetti", count, lift, tint }));

/** What each event shows. */
export const EFFECTS: Partial<Record<LevelEventType, Effect[]>> = {
    jump: [{ name: "Dust", count: 6 }],
    land: [{ name: "Dust", count: 9 }],
    crumble: [{ name: "Dust", count: 8, lift: -0.2 }],
    stomp: [{ name: "Stars", count: 8 }, { name: "Dust", count: 6 }],
    kick: [{ name: "Stars", count: 6 }],
    knock: [{ name: "Stars", count: 8, lift: 0.3 }],
    coin: [{ name: "Gold", count: 8 }],
    big: [{ name: "Gold", count: 34 }, { name: "Ring", count: 1, tint: GOLD }],
    bump: [{ name: "Dust", count: 4 }],
    power: [{ name: "Gold", count: 16, lift: 0.4 }, { name: "Ring", count: 1, lift: 0.4, tint: TEAL }],
    grow: [{ name: "Ring", count: 1, lift: 0.7, tint: TEAL }],
    shrink: [{ name: "Ring", count: 1, lift: 0.5, tint: PINK }, { name: "Dust", count: 8, lift: 0.4 }],
    oneUp: [{ name: "Confetti", count: 16, lift: 0.5, tint: PINK }, { name: "Ring", count: 1, lift: 0.5, tint: PINK }],
    die: [{ name: "Stars", count: 12, lift: 0.5 }],
    shoot: [{ name: "Embers", count: 5 }],
    fizzle: [{ name: "Embers", count: 14 }],
    break: [{ name: "Bricks", count: 12 }, { name: "Dust", count: 8 }],
    checkpoint: [...party(8, 1.8), { name: "Ring", count: 1, lift: 2, tint: TEAL }],
    clear: party(14, 1),
    gate: [{ name: "Dust", count: 8 }],
    thud: [{ name: "Dust", count: 26 }],
    bossShot: [{ name: "Embers", count: 8, lift: 0.6 }],
    bossHit: [{ name: "Slime", count: 20 }, { name: "Stars", count: 8 }, { name: "Ring", count: 1, tint: WHITE }],
    bossDown: [{ name: "Slime", count: 45, lift: -0.8 }, { name: "Gold", count: 40, lift: -0.8 }, { name: "Ring", count: 1, tint: GOLD }],
};
