type Listener = () => void;

/** Page changes through the History API. */
export class Router {
  private readonly listeners = new Set<Listener>();
  private returning = false;

  constructor() {
    window.addEventListener('popstate', () => this.notify(true));
  }

  /** Whether the person came here with the buttons of the browser. */
  isReturning(): boolean {
    return this.returning;
  }

  location(): string {
    return window.location.pathname + window.location.search + window.location.hash;
  }

  open(path: string) {
    if (path !== this.location()) window.history.pushState(null, '', path);

    this.notify();
  }

  /** Changes the address without a new step in the history, for filters and redirects. */
  replace(path: string) {
    window.history.replaceState(null, '', path);
    this.notify();
  }

  subscribe(listener: Listener): Listener {
    this.listeners.add(listener);

    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify(returning = false) {
    this.returning = returning;
    this.listeners.forEach((listener) => listener());
  }
}
