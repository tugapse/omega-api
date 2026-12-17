/** What happens in a level, for whoever makes sounds, particles or shakes the camera. */
export type LevelEventType =
    | "jump" | "land" | "crumble" | "die" | "grow" | "shrink" | "oneUp"
    | "coin" | "big" | "bump" | "break" | "item" | "power"
    | "stomp" | "kick" | "knock" | "shoot" | "fizzle"
    | "checkpoint" | "clear"
    | "gate" | "bossHit" | "bossDown" | "thud" | "bossShot" | "drop";

export interface LevelEvent {
    type: LevelEventType;
    x: number;
    y: number;
}
