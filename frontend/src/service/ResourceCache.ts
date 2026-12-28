type Listener = () => void;

/** Keeps the last answers in memory, so going back shows the page at once while it refreshes. */
export class ResourceCache {
  private readonly answers = new Map<string, unknown>();
  private readonly listeners = new Map<Listener, string>();

  get<T>(path: string): T | null {
    return (this.answers.get(path) as T | undefined) ?? null;
  }

  set(path: string, value: unknown) {
    this.answers.set(path, value);
  }

  /** A change can touch any page, because everything is calculated from the same records. All of them ask again. */
  changed() {
    [...this.listeners.keys()].forEach((listener) => listener());
  }

  subscribe(path: string, listener: Listener): Listener {
    this.listeners.set(listener, path);

    return () => {
      this.listeners.delete(listener);
    };
  }
}
