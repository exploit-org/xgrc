import { SIGN_IN_RETRY_MS } from '../constant/api.ts';

const LAST_ATTEMPT = 'xgrc.sign-in-attempt';

type Page = {
  readonly storage: Pick<Storage, 'getItem' | 'setItem'>;
  /** The address to come back to after the sign-in. */
  address(): string;
  open(path: string): void;
  now(): number;
};

/** Loads the current page again from the server, which leads to the identity provider and back to this page. */
export class SignIn {
  private readonly page: Page;

  constructor(page: Page) {
    this.page = page;
  }

  /** Stops after one try. Without this limit a server that answers 401 to a signed-in person reloads forever. */
  start() {
    const previous = Number(this.page.storage.getItem(LAST_ATTEMPT) ?? 0);

    if (this.page.now() - previous > SIGN_IN_RETRY_MS) this.open();
  }

  open() {
    this.page.storage.setItem(LAST_ATTEMPT, String(this.page.now()));
    this.page.open(this.page.address());
  }
}
