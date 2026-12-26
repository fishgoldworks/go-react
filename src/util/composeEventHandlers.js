/** MIT License. Copyright (c) 2026 Michael Ko. */

/**
 * Run a consumer event handler before internal behavior, respecting cancellation.
 * @param {Function|null} consumerHandler Optional consumer handler.
 * @param {Function|null} internalHandler Optional internal behavior.
 * @param {Object} [options] Event composition policy.
 * @param {boolean} [options.checkDefaultPrevented=true] Skip canceled behavior.
 * @returns {Function} Synchronous handler; does not await or consume promises.
 */
export default function composeEventHandlers(consumerHandler, internalHandler, { checkDefaultPrevented = true } = {}) {
  // Invalid configuration is an error; missing handlers are normal.
  if (
    (consumerHandler !== null && consumerHandler !== undefined && typeof consumerHandler !== 'function') ||
    (internalHandler !== null && internalHandler !== undefined && typeof internalHandler !== 'function') ||
    typeof checkDefaultPrevented !== 'boolean'
  ) {
    throw new TypeError('composeEventHandlers expects optional functions and a boolean checkDefaultPrevented.');
  }
  return function composedHandler(...args) {
    if (consumerHandler) Reflect.apply(consumerHandler, this, args);
    if (internalHandler && (!checkDefaultPrevented || !args[0].defaultPrevented)) {
      Reflect.apply(internalHandler, this, args);
    }
  };
}
