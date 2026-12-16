/** Where each portaled element sat before `[appPortal]` moved it to <body>. */
const PORTAL_ORIGINS = new WeakMap<Element, Element>();

export function rememberPortalOrigin(element: Element, origin: Element | null): void {
  if (origin) {
    PORTAL_ORIGINS.set(element, origin);
  }
}

export function forgetPortalOrigin(element: Element): void {
  PORTAL_ORIGINS.delete(element);
}

/** Like `container.contains(node)`, but a node inside a portal counts as being where the portal came from. */
export function containsAcrossPortals(container: Element, node: Node | null): boolean {
  if (!node) {
    return false;
  }
  if (container.contains(node)) {
    return true;
  }
  const portal = findPortal(node instanceof Element ? node : node.parentElement);
  return portal ? containsAcrossPortals(container, PORTAL_ORIGINS.get(portal) || null) : false;
}

function findPortal(element: Element | null): Element | null {
  if (!element) {
    return null;
  }
  return PORTAL_ORIGINS.has(element) ? element : findPortal(element.parentElement);
}
