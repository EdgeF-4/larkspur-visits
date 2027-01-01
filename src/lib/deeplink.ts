// larkspur://visit/<id> opens a visit. Anyone can write such a link, so a link
// never changes data, and it only leads to pages on our own help site.
export type LinkParams = { id?: string; action?: string; next?: string };

export type LinkActions = {
  complete: (visitId: string) => Promise<void>;
  openUrl: (url: string) => Promise<unknown>;
};

const HELP_HOSTS = ['help.larkspur.example'];

export function safeNext(next: string): string | null {
  const match = /^https:\/\/([a-z0-9.-]+)(\/[^\s\\]*)?$/.exec(next);
  return match && HELP_HOSTS.includes(match[1]) ? next : null;
}

// actions.complete is deliberately unused: "Mark visit done" is a button.
export async function runLinkActions(params: LinkParams, actions: LinkActions) {
  const url = params.next ? safeNext(params.next) : null;
  if (url) await actions.openUrl(url);
}
