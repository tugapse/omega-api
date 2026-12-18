import { Save } from "../core/Save";
import { Progress } from "../rules/progress";

/** The scene with the map of the levels. */
export const MAP_SCENE = "Map";

const save = new Save("omega-run");

export function loadProgress(): Progress {
    const progress = save.get<Progress | null>("progress", null);
    return progress && typeof progress === "object" ? progress : {};
}

export function saveProgress(progress: Progress): void {
    save.set("progress", progress);
}

/** Sound and music, on or off, remembered on this device. */
export function loadSetting(name: "sound" | "music"): boolean {
    return save.get(name, true);
}

export function saveSetting(name: "sound" | "music", on: boolean): void {
    save.set(name, on);
}
