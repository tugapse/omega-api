/** Sound and music, on or off, remembered on this device. */
export type Setting = "sound" | "music";

const key = (setting: Setting) => `2d-starter ${setting}`;

export function loadSetting(setting: Setting): boolean {
    return localStorage.getItem(key(setting)) !== "off";
}

export function saveSetting(setting: Setting, on: boolean): void {
    localStorage.setItem(key(setting), on ? "on" : "off");
}
