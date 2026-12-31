/**
 * Tipsy's own web pages, from `web/`. Firebase Hosting gives this address to the
 * project `tipsyreact`. The stores ask for the first four.
 */
const SITE = "https://tipsyreact.web.app";

export const LINKS = {
  privacy: `${SITE}/privacy/`,
  terms: `${SITE}/terms/`,
  deleteAccount: `${SITE}/delete-account/`,
  childSafety: `${SITE}/child-safety/`,
} as const;
