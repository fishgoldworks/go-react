/** MIT License. Copyright (c) 2026 Michael Ko. */
// Internal diagnostic names; never initialize lazy components to name them.
export default function getComponentName(Component) {
  if (typeof Component === 'string') return Component;
  return Component?.displayName || Component?.name ||
    Component?.render?.displayName || Component?.render?.name ||
    Component?.type?.displayName || Component?.type?.name || 'Component';
}
