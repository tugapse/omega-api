import { SunBehaviour, type Scene } from "omega-game-engine";

/** The hour of the scene's day, from 0 to 24; null in a scene without a day cycle. */
export function hourOf(scene: Scene): number | null {
    return scene?.findBehaviour(SunBehaviour)?.dayCycleSettings.timeOfDay.value ?? null;
}

/** Whether an hour is between two others, also over midnight: from 19 to 6 is the night. */
export function isBetween(hour: number, from: number, to: number): boolean {
    return from <= to ? hour >= from && hour < to : hour >= from || hour < to;
}

/** A flame's unrest: a number that wanders between -1 and 1, another way for each `seed`. */
export function flicker(time: number, seed: number): number {
    return 0.5 * Math.sin(time * 7.3 + seed) + 0.3 * Math.sin(time * 13.1 + seed * 2.7) + 0.2 * Math.sin(time * 23.7 + seed * 5.1);
}
