export function getOverlay(): HTMLElement {
  const el = document.getElementById('overlay');
  if (!el) throw new Error('overlay root missing');
  return el;
}

export function clearOverlay() {
  getOverlay().innerHTML = '';
}

export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  html?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (html !== undefined) node.innerHTML = html;
  return node;
}
