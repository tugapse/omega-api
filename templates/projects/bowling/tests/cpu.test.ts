import { describe, it } from "node:test";
import { expect } from "./expect";
import { CPU_ERROR, planThrow } from "../Files/Scripts/rules/cpu";

const PIN_10 = { x: 0.457, z: -19.08 };
const rack = Array.from({ length: 10 }, (_, i) => ({ x: (i % 4) * 0.1, z: -18.29 - (i % 4) * 0.26 }));

describe("the computer's throw", () => {
    it("aims a leave at its front pin, with a straight ball", () => {
        const plan = planThrow("hard", [PIN_10], () => 0.5);
        expect(plan.aim).toBeGreaterThan(0);
        expect(Math.abs(plan.throw.spin)).toBeLessThan(2);
    });

    it("hooks into the pocket on a full rack", () => {
        expect(planThrow("hard", rack, () => 0.5).throw.spin).toBeGreaterThan(5);
    });

    it("finds a line past fixed obstacles", () => {
        const discs = [{ x: 0.05, z: -6, r: 0.2 }, { x: -0.1, z: -11, r: 0.2 }];
        const plan = planThrow("hard", rack, () => 0.5, discs);
        const at = (z: number) => plan.x + Math.tan(plan.aim) * (-0.25 - z);
        for (const d of discs) expect(Math.abs(at(d.z) - d.x)).toBeGreaterThan(d.r - 0.02);
    });

    it("gets steadier with skill", () => {
        expect(CPU_ERROR.hard.aim).toBeLessThan(CPU_ERROR.medium.aim);
        expect(CPU_ERROR.medium.aim).toBeLessThan(CPU_ERROR.easy.aim);
    });
});
