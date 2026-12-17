// What was done in each level, by the name of its scene. A level opens when the
// one before it is finished.

export interface LevelProgress {
    done: boolean;
    /** The big coins found. */
    big: boolean[];
    best: number;
}

export type Progress = Record<string, LevelProgress>;

export const BIG_COINS = 3;

/** The levels among the project's scenes: the ones called "1-2 Something", in order. */
export function levelNames(scenes: readonly string[]): string[] {
    return scenes.filter((name) => /^\d+-\d+ /.test(name)).sort((a, b) => a.localeCompare(b, "en", { numeric: true }));
}

/** "1-2 Hills" is level 2 of world 1. */
export function levelTitle(scene: string): { world: number; number: string; title: string } {
    const [, world, level, title] = /^(\d+)-(\d+) (.*)$/.exec(scene) ?? [null, "1", "", scene];
    return { world: Number(world), number: level ? `${world}-${level}` : "", title };
}

/** One level's progress; what was saved badly counts as nothing done. */
export function levelProgress(progress: Progress, name: string): LevelProgress {
    const saved = progress?.[name] as Partial<LevelProgress> | undefined;
    return {
        done: saved?.done === true,
        big: Array.from({ length: BIG_COINS }, (_, i) => Array.isArray(saved?.big) && saved.big[i] === true),
        best: typeof saved?.best === "number" && saved.best > 0 ? Math.floor(saved.best) : 0,
    };
}

export function recordClear(progress: Progress, name: string, points: number, big: readonly boolean[]): Progress {
    const before = levelProgress(progress, name);
    return { ...progress, [name]: { done: true, best: Math.max(before.best, points), big: before.big.map((found, i) => found || !!big[i]) } };
}

export function isOpen(progress: Progress, levels: readonly string[], index: number): boolean {
    return index === 0 || levelProgress(progress, levels[index - 1] ?? "").done;
}

export function totals(progress: Progress, levels: readonly string[]): { done: number; big: number; points: number } {
    const all = levels.map((name) => levelProgress(progress, name));
    return {
        done: all.filter((p) => p.done).length,
        big: all.reduce((sum, p) => sum + p.big.filter(Boolean).length, 0),
        points: all.reduce((sum, p) => sum + p.best, 0),
    };
}
