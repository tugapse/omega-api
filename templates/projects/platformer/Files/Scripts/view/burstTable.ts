import { LevelEventType } from "../level/LevelEvent";

export type BitKind = "dust" | "gold" | "star" | "pink" | "teal" | "brick";

export interface Burst {
    kind: BitKind;
    count: number;
    /** m/s. */
    speed: number;
    /** 0 flies out all round, 1 straight up. */
    up?: number;
    /** Seconds. */
    life?: number;
    size?: number;
    gravity?: number;
    /** Starts this much higher than where it happened. */
    lift?: number;
}

/** The bits each event throws. */
export const BURSTS: Partial<Record<LevelEventType, Burst[]>> = {
    jump: [{ kind: "dust", count: 4, speed: 2.5, up: 0.2, life: 0.35, gravity: 4 }],
    land: [{ kind: "dust", count: 5, speed: 3, up: 0.1, life: 0.4, size: 0.14, gravity: 3 }],
    stomp: [{ kind: "star", count: 6, speed: 5, up: 0.6, life: 0.45 }],
    kick: [{ kind: "star", count: 6, speed: 5, up: 0.6, life: 0.45 }],
    coin: [{ kind: "gold", count: 4, speed: 3, up: 0.8, life: 0.4, size: 0.1, gravity: 6 }],
    big: [{ kind: "gold", count: 16, speed: 6, life: 0.8, size: 0.14, gravity: 8 }],
    power: [{ kind: "gold", count: 10, speed: 5, up: 0.7, lift: 0.4 }],
    fizzle: [{ kind: "gold", count: 4, speed: 3, life: 0.25, size: 0.08 }],
    break: [{ kind: "brick", count: 6, speed: 11, up: 0.7, life: 1, size: 0.3, gravity: 40 }],
    checkpoint: [{ kind: "teal", count: 12, speed: 5, up: 0.8, life: 0.9, gravity: 8, lift: 2 }],
    clear: [{ kind: "teal", count: 16, speed: 7, up: 0.9, life: 1.2, size: 0.13, gravity: 9, lift: 1 }],
    thud: [{ kind: "dust", count: 10, speed: 5, up: 0.15, size: 0.22, gravity: 3 }],
    bossHit: [
        { kind: "pink", count: 12, speed: 7, up: 0.7, size: 0.15 },
        { kind: "star", count: 6, speed: 5, up: 0.8, life: 0.5 },
    ],
    bossDown: [
        { kind: "pink", count: 20, speed: 10, life: 1, size: 0.2, lift: -0.8 },
        { kind: "gold", count: 16, speed: 8, up: 0.7, life: 1.2, size: 0.14, lift: -0.8 },
    ],
};
