/** The engine's revs for its sound: they climb through each gear and fall back at the change. */
export class Gearbox {
    /** Where each gear tops out, as a share of the top speed. */
    static readonly GEARS = [0.2, 0.38, 0.56, 0.76, 1];
    /** The revs a gear starts from. */
    static readonly IDLE = 0.18;

    /** The revs, 0 to 1, at a share of the top speed. */
    static revs(share: number): number {
        let low = 0;
        for (const top of Gearbox.GEARS) {
            if (share <= top) return Gearbox.IDLE + (1 - Gearbox.IDLE) * ((share - low) / (top - low));
            low = top;
        }
        return 1;
    }
}
