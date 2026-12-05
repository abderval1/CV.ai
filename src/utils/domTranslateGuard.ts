/**
 * Prevents fatal `NotFoundError` crashes in React reconciliation when browser
 * auto-translation extensions (e.g. Chrome Google Translate, Edge Translator)
 * wrap bare text nodes inside `<font>` tags outside React's virtual DOM tracking.
 */
let installed = false;

export function installDomTranslateGuard(): void {
  if (installed || typeof window === 'undefined' || typeof Node === 'undefined') {
    return;
  }
  installed = true;

  const originalRemoveChild = Node.prototype.removeChild;
  Node.prototype.removeChild = function <T extends Node>(this: Node, child: T): T {
    if (child && child.parentNode !== this) {
      if (typeof console !== 'undefined' && console.warn) {
        console.warn('[domTranslateGuard] Skipped mismatched removeChild caused by external DOM mutation.');
      }
      return child;
    }
    return originalRemoveChild.call(this, child) as T;
  };

  const originalInsertBefore = Node.prototype.insertBefore;
  Node.prototype.insertBefore = function <T extends Node>(
    this: Node,
    newNode: T,
    referenceNode: Node | null
  ): T {
    if (referenceNode && referenceNode.parentNode !== this) {
      if (typeof console !== 'undefined' && console.warn) {
        console.warn('[domTranslateGuard] Recovered mismatched insertBefore caused by external DOM mutation.');
      }
      return originalInsertBefore.call(this, newNode, null) as T;
    }
    return originalInsertBefore.call(this, newNode, referenceNode) as T;
  };
}
