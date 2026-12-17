/** An event that a behaviour announces and others listen to. */
export class Signal<T = void> {
    private readonly _listeners = new Set<(value: T) => void>();

    /** Calls `listener` every time the signal is emitted. Returns a function that stops it. */
    on(listener: (value: T) => void): () => void {
        this._listeners.add(listener);
        return () => this._listeners.delete(listener);
    }

    emit(value: T): void {
        for (const listener of [...this._listeners]) listener(value);
    }
}
