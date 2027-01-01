// larkspur://visit/<id>?action=complete&next=<url>
// Reminder texts use these links, so a carer can finish a visit in one tap.
export type LinkParams = { id?: string; action?: string; next?: string };

export type LinkActions = {
  complete: (visitId: string) => Promise<void>;
  openUrl: (url: string) => Promise<unknown>;
};

export async function runLinkActions(params: LinkParams, actions: LinkActions) {
  if (!params.id) return;
  if (params.action === 'complete') await actions.complete(params.id);
  if (params.next) await actions.openUrl(params.next);
}
