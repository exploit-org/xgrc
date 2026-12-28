import { Router } from './Router.ts';

let instance: Router | null = null;

/** Created on the first use, because it needs a browser window. */
export function router(): Router {
  instance ??= new Router();

  return instance;
}
