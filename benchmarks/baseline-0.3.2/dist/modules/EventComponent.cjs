"use strict";

Object.defineProperty(exports, "__esModule", {
  value: true
});
exports.default = exports.EventComponent = exports.COMPONENT_EVENT_TYPES = void 0;
var _react = require("react");
var _events = require("events");
var _propTypes = _interopRequireDefault(require("prop-types"));
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
/**
 * MIT License
 * Copyright (c) 2024 Michael Ko.
 */

const COMPONENT_EVENT_TYPES = exports.COMPONENT_EVENT_TYPES = Object.freeze({
  MOUNT: 'mount',
  UNMOUNT: 'unmount',
  UPDATE: 'update'
});

/**
 * A React Component that notifies events and manages event handlers through props and methods.
 * By default, EventComponent notifies the following component lifecycle events.
 *
 * NOTE: Subclasses of this class may notify other custom events.
 *
 * - Component mounted
 * - Component will unmount
 * - Component updated
 *
 * To register an event handler for the events, use the following props and methods.
 *
 * NOTE: The event handler props only allows you to register one event handler at any given time.
 * To register multiple event handlers, use the 'on' method.
 *
 * |        Event       |    Prop   |         Method          |
 * |--------------------|-----------|-------------------------|
 * | mounted            | onMount   | .on('mount', handler)   |
 * | will unmount       | onUnmount | .on('unmount', handler) |
 * | updated            | onUpdate  | .on('update', handler)  |
 *
 * @class
 * @extends React.Component
 * @prop {Object} [eventContext] - An optional context object to be passed along with emitted events. If not provided, the component's current React context (`this.context`) is used.
 * @prop {Function} [onMount] - A callback function invoked when the component is mounted.
 * @prop {Function} [onUnmount] - A callback function invoked when the component is about to be unmounted.
 * @prop {Function} [onUpdate] - A callback function invoked when the component is updated.
 *
 * @author Michael Ko
 * @version 1.2.0
 */
class EventComponent extends _react.Component {
  /**
   * Constructs the EventComponent instance.
   */
  constructor(props) {
    super(props);
    this.eventBus = new _events.EventEmitter();
  }

  /**
   * Notifies the 'mount' event when this component is mounted.
   */
  componentDidMount() {
    const onMount = this.props.onMount;
    this.notifyEvent(COMPONENT_EVENT_TYPES.MOUNT, {
      detail: {
        target: this
      }
    }, onMount);
  }

  /**
   * Notifies the 'unmount' event when this component is about to unmount.
   */
  componentWillUnmount() {
    const onUnmount = this.props.onUnmount;
    this.notifyEvent(COMPONENT_EVENT_TYPES.UNMOUNT, {
      detail: {
        target: this
      }
    }, onUnmount);
  }

  /**
   * Notifies the 'update' event when this component is updated.
   * @param {Object} prevProps - The previous props.
   * @param {Object} prevState - The previous state.
   * @param {*} snapshot - The snapshot before the update.
   */
  componentDidUpdate(prevProps, prevState, snapshot) {
    const onUpdate = this.props.onUpdate;
    this.notifyEvent(COMPONENT_EVENT_TYPES.UPDATE, {
      detail: {
        target: this,
        props: this.props,
        state: this.state,
        prevProps,
        prevState,
        snapshot
      }
    }, onUpdate);
  }

  /**
   * Returns the event context to be passed along with with notified events.
   *
   * The value is taken from the `eventContext` prop if it is defined;
   * otherwise, it falls back to the component's current React context (`this.context`).
   * @returns {*} The resolved event context value.
   * @since 1.2.0
   */
  getEventContext() {
    const _this$props$eventCont = this.props.eventContext,
      eventContext = _this$props$eventCont === void 0 ? this.context : _this$props$eventCont;
    return eventContext;
  }

  /**
   * Notifies registered handlers of an event of the specified type.
   * - If an `Event` instance is provided, its own `type` is used and the event
   *   is notified directly.
   * - If a string is provided, a new `CustomEvent` is created with that type
   *   and the given `eventOptions`.
   *
   * Handlers and the optional callback are invoked with the event and the context
   * returned by `getEventContext()`, i.e. `(event, context)`.
   * @param {(string|Event)} event - The event type (string) or an existing `Event` instance.
   * @param {Object} [eventOptions] - Options object passed to the `CustomEvent` constructor
   *   when creating a new event. May include properties such as:
   *   - `detail`: custom data associated with the event
   *   - `bubbles`: whether the event bubbles (default: false)
   *   - `cancelable`: whether the event is cancelable (default: false)
   *   - `composed`: whether the event crosses the shadow DOM boundary (default: false)
   *   Ignored if `event` is already an `Event`.
   * @param {Function} [callback] - Optional callback invoked with the event and the event context.
   * @returns {Event} The event object created or passed.
   * @since 1.0.0
   */
  notifyEvent(event, eventOptions, callback) {
    let eventType;
    let evt;

    // Events from iframes belong to another realm, so instanceof alone fails.
    // Recognise the Event interface without requiring one global constructor.
    const isEvent = event !== null && typeof event === 'object' && typeof event.type === 'string' && typeof event.preventDefault === 'function' && typeof event.stopPropagation === 'function';
    if (isEvent) {
      eventType = event.type;
      evt = event;
    } else {
      eventType = event;
      evt = new CustomEvent(eventType, eventOptions);
    }
    const context = this.getEventContext();
    this.eventBus.emit(eventType, evt, context);
    callback === null || callback === void 0 || callback(evt, context);
    return evt;
  }

  /**
   * Registers an event handler for a specific event type.
   * @param {string} eventType - The type of the event to listen for.
   * @param {Function} handler - The handler function to call when the event is emitted.
   * @returns {EventComponent} The current instance.
   * @since 1.0.0
   */
  on(eventType, handler) {
    this.eventBus.on(eventType, handler);
    return this;
  }

  /**
   * Removes an event handler for a specific event type.
   * @param {string} eventType - The type of the event to stop listening for.
   * @param {Function} handler - The handler function to remove.
   * @returns {EventComponent} The current instance.
   * @since 1.0.0
   */
  off(eventType, handler) {
    this.eventBus.off(eventType, handler);
    return this;
  }

  /**
   * Registers an event handler for a specific event type that is called at most once.
   * @param {string} eventType - The type of the event to listen for.
   * @param {Function} handler - The handler function to call when the event is emitted.
   * @returns {EventComponent} The current instance.
   * @since 1.0.0
   */
  once(eventType, handler) {
    this.eventBus.once(eventType, handler);
    return this;
  }
}
exports.EventComponent = EventComponent;
EventComponent.propTypes = {
  eventContext: _propTypes.default.object,
  onMount: _propTypes.default.func,
  onUnmount: _propTypes.default.func,
  onUpdate: _propTypes.default.func
};
var _default = exports.default = EventComponent;
//# sourceMappingURL=EventComponent.cjs.map
