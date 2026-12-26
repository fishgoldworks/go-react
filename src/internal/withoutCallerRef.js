/** MIT License. Copyright (c) 2026 Michael Ko. */
// React 19 can supply ref in props even without a forwardRef wrapper.
// Copy only when needed and avoid reading React 18's non-enumerable warning getter.
export default function withoutCallerRef(props) {
  if (!Object.prototype.hasOwnProperty.call(props, 'ref')) return props;
  const ordinaryProps = { ...props };
  delete ordinaryProps.ref;
  return ordinaryProps;
}
