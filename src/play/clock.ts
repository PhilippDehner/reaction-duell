/** Game time that stops while the game is paused. */
export class GameClock {
  private offset = 0;
  private pausedAt: number | null = null;

  constructor(private readonly real: () => number = () => performance.now()) {}

  now(): number {
    return (this.pausedAt ?? this.real()) - this.offset;
  }

  pause() {
    if (this.pausedAt === null) this.pausedAt = this.real();
  }

  resume() {
    if (this.pausedAt !== null) {
      this.offset += this.real() - this.pausedAt;
      this.pausedAt = null;
    }
  }

  get paused(): boolean {
    return this.pausedAt !== null;
  }
}
