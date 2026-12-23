import type { Save } from "../core/Save";
import { CUPS } from "./Cup";
import { Ghost } from "./Ghost";
import { Medals } from "./Medals";

/** The best of the player on a track. Medals count 1 (bronze) to 3 (gold). */
export interface TrackRecord {
    lap: number;
    points: number;
    lapMedal: number;
    driftMedal: number;
}

const NOTHING: TrackRecord = { lap: 0, points: 0, lapMedal: 0, driftMedal: 0 };

/** What the player has won, remembered on this device. */
export class Progress {
    constructor(private readonly save: Pick<Save, "get" | "set">) { }

    track(scene: string): TrackRecord {
        return this.tracks[scene] ?? NOTHING;
    }

    private get tracks(): Record<string, TrackRecord> {
        return this.save.get("tracks", {});
    }

    /** Records a race on a track of this length. Returns the medals that it won: the lap's and the drift's, 0 for no better. */
    recordRace(scene: string, length: number, lap: number, points: number): { lap: number; drift: number } {
        const before = this.track(scene), best = lap > 0 && (!before.lap || lap < before.lap) ? lap : before.lap;
        const most = Math.max(before.points, Math.floor(points));
        const now = { lap: best, points: most, lapMedal: Medals.forLap(length, best), driftMedal: Medals.forDrift(length, most) };
        this.save.set("tracks", { ...this.tracks, [scene]: now });
        const won = (after: number, was: number) => (after > was ? after : 0);
        return { lap: won(now.lapMedal, before.lapMedal), drift: won(now.driftMedal, before.driftMedal) };
    }

    /** All the medals together. They open the other cars. */
    get medals(): number {
        return Object.values(this.tracks).reduce((sum, track) => sum + track.lapMedal + track.driftMedal, 0);
    }

    /** The best place in a cup, or 0. */
    cupPlace(name: string): number {
        return this.save.get<Record<string, number>>("cups", {})[name] ?? 0;
    }

    recordCup(name: string, place: number): void {
        const best = this.cupPlace(name);
        if (!best || place < best) this.save.set("cups", { ...this.save.get("cups", {}), [name]: place });
    }

    /** A cup opens with a podium in the one before. */
    isCupOpen(index: number): boolean {
        const before = index ? this.cupPlace(CUPS[index - 1].name) : 1;
        return before >= 1 && before <= 3;
    }

    ghost(track: string): Ghost | null {
        return Ghost.from(this.save.get<{ time: number; data: number[] } | null>(`ghost.${track}`, null));
    }

    keepGhost(track: string, ghost: Ghost): void {
        this.save.set(`ghost.${track}`, ghost);
    }

    get car(): string {
        return this.save.get("car", "");
    }

    set car(name: string) {
        this.save.set("car", name);
    }
}
