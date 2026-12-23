/** Times as the player reads them. */
export class TimeText {
    /** m:ss.cc */
    static of(seconds: number): string {
        if (!isFinite(seconds)) return "–:––.––";
        const hundredths = Math.round(seconds * 100);
        const minutes = Math.floor(hundredths / 6000), rest = Math.floor((hundredths % 6000) / 100), cents = hundredths % 100;
        return `${minutes}:${String(rest).padStart(2, "0")}.${String(cents).padStart(2, "0")}`;
    }

    /** A difference: +s.cc or −s.cc. */
    static delta(seconds: number): string {
        return `${seconds < 0 ? "−" : "+"}${Math.abs(seconds).toFixed(2)}`;
    }
}
