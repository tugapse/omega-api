/** A time as m:ss.cc (or ss.cc under a minute). */
export function formatTime(t: number): string {
    if (!isFinite(t)) return "–:––.––";
    const cs = Math.round(t * 100);
    const m = Math.floor(cs / 6000), s = Math.floor((cs % 6000) / 100), c = cs % 100;
    return `${m}:${String(s).padStart(2, "0")}.${String(c).padStart(2, "0")}`;
}

/** A difference as +s.cc or −s.cc. */
export const formatDelta = (d: number) => `${d < 0 ? "−" : "+"}${Math.abs(d).toFixed(2)}`;
