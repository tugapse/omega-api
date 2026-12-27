import { readFileSync } from "node:fs";
import { beforeEach, describe, it } from "node:test";
import { Input, InputMapConfig, Keybord } from "omega-game-engine";
import { expect } from "./expect";
import { TextLevel } from "./textLevel";

// The actions as the project has them: the keys tried here are the ones the player has.
const templates = process.env.TEMPLATES_ROOT ?? "../omega-api/templates/projects";
const project = JSON.parse(readFileSync(`${templates}/platformer/Files/Settings/Project.project`, "utf8"));

/** One frame of the controls with these keys down. */
const hold = (level: TextLevel, ...keys: string[]) => {
    for (const key of Object.keys(Keybord.keyDown)) Keybord.keyDown[key] = false;
    for (const key of keys) Keybord.keyDown[key] = true;
    Input.update();
    level.controls.update(1 / 60);
    return level.controls.read();
};

describe("keys", () => {
    beforeEach(() => Input.loadMap(project.data.input as InputMapConfig));
    const level = () => {
        const l = new TextLevel(["S........F", "##########"]);
        l.controls._autopilot = null;
        hold(l);
        return l;
    };
    it("the arrows and A D move", () => {
        for (const [key, side] of [["arrowright", "right"], ["d", "right"], ["arrowleft", "left"], ["a", "left"]] as const) {
            expect(hold(level(), key)[side]).toBe(true);
        }
    });
    it("Shift runs, and goes with an arrow", () => {
        const input = hold(level(), "shift", "arrowright");
        expect(input.run && input.right).toBe(true);
    });
    it("a held jump is pressed once", () => {
        const l = level();
        expect(hold(l, " ").jumpPressed).toBe(true);
        expect(hold(l, " ").jumpPressed).toBe(false);
        expect(hold(l, " ").jump).toBe(true);
    });
    it("the press that closes the pause does not jump", () => {
        const l = level();
        l.game.pause();
        hold(l, " ");
        l.game.resume();
        expect(hold(l, " ").jump).toBe(false);
        hold(l);
        expect(hold(l, " ").jumpPressed).toBe(true);
    });
});
