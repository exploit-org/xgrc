type Listener = (message: string) => void;

const VISIBLE_MS = 2_600;
let listener: Listener = () => {};
let timer: ReturnType<typeof setTimeout> | undefined;

/** Says shortly that something happened. */
export function say(message: string) {
  clearTimeout(timer);
  listener(message);
  timer = setTimeout(() => listener(''), VISIBLE_MS);
}

export function onToast(next: Listener) {
  listener = next;
}
