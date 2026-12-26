"use strict";

Object.defineProperty(exports, "__esModule", {
  value: true
});
exports.default = composeEventHandlers;
/** MIT License. Copyright (c) 2026 Michael Ko. */

/**
 * Run a consumer event handler before internal behavior, respecting cancellation.
 * @param {Function|null} consumerHandler Optional consumer handler.
 * @param {Function|null} internalHandler Optional internal behavior.
 * @param {Object} [options] Event composition policy.
 * @param {boolean} [options.checkDefaultPrevented=true] Skip canceled behavior.
 * @returns {Function} Synchronous handler; does not await or consume promises.
 */
function composeEventHandlers(consumerHandler, internalHandler) {
  let _ref = arguments.length > 2 && arguments[2] !== undefined ? arguments[2] : {},
    _ref$checkDefaultPrev = _ref.checkDefaultPrevented,
    checkDefaultPrevented = _ref$checkDefaultPrev === void 0 ? true : _ref$checkDefaultPrev;
  // Invalid configuration is an error; missing handlers are normal.
  if (consumerHandler != null && typeof consumerHandler !== 'function' || internalHandler != null && typeof internalHandler !== 'function' || typeof checkDefaultPrevented !== 'boolean') {
    throw new TypeError('composeEventHandlers expects optional functions and a boolean checkDefaultPrevented.');
  }
  return function composedHandler() {
    for (var _len = arguments.length, args = new Array(_len), _key = 0; _key < _len; _key++) {
      args[_key] = arguments[_key];
    }
    consumerHandler === null || consumerHandler === void 0 || consumerHandler.apply(this, args);
    if (internalHandler && (!checkDefaultPrevented || !args[0].defaultPrevented)) {
      internalHandler.apply(this, args);
    }
  };
}
//# sourceMappingURL=composeEventHandlers.cjs.map
