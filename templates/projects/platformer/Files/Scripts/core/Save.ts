/** Values remembered on this device. Without storage (a private window) the game still plays. */
export class Save {
    constructor(private readonly prefix: string) { }

    get<T>(key: string, fallback: T): T {
        try {
            const text = localStorage.getItem(`${this.prefix}.${key}`);
            return text === null ? fallback : JSON.parse(text) as T;
        } catch {
            return fallback;
        }
    }

    set(key: string, value: unknown): void {
        try {
            localStorage.setItem(`${this.prefix}.${key}`, JSON.stringify(value));
        } catch {
            /* nothing is remembered */
        }
    }
}
