/** What a driver does with the controls at one moment. */
export class CarInput {
    constructor(
        /** The accelerator, 0 to 1. */
        public throttle = 0,
        /** The brake, 0 to 1. Held at a standstill, it drives backwards. */
        public brake = 0,
        /** The wheel, -1 (left) to 1 (right). */
        public steer = 0,
        public handbrake = false,
    ) { }

    /** Hands off the controls. */
    static none(): CarInput {
        return new CarInput();
    }

    /** This input and another one together: the stronger of each control wins. */
    strongest(other: CarInput): CarInput {
        return new CarInput(
            Math.max(this.throttle, other.throttle),
            Math.max(this.brake, other.brake),
            Math.abs(other.steer) > Math.abs(this.steer) ? other.steer : this.steer,
            this.handbrake || other.handbrake,
        );
    }
}
