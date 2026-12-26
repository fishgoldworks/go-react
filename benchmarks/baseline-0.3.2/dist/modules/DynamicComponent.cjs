"use strict";

Object.defineProperty(exports, "__esModule", {
  value: true
});
exports.default = void 0;
var _EventComponent = _interopRequireDefault(require("./EventComponent.cjs"));
var _propTypes = _interopRequireDefault(require("prop-types"));
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
/**
 * MIT License
 * Copyright (c) 2024 Michael Ko.
 */

// Latest registration wins; an older instance must not clear its successor.
const controllerOwners = new WeakMap();

/**
 * This component renders dynamic content based on its internal state, using a custom render function,
 * with the state controlled by an external controller passed as a prop.
 *
 * This is useful when you want to update the view from anywhere in the app with access
 * to the controller object, such as managing modal windows or refreshing live data feeds.
 *
 * `controller.setComponent(instance)` should return a disposer, or support
 * `setComponent(null)` for cleanup. Prefer a disposer when callers outside this
 * component also register with the controller: the fallback ownership guard can
 * only observe registrations performed by this module. No older owner is restored
 * automatically when the latest owner unmounts.
 *
 * @author Michael Ko
 * @version 1.0.0
 */
class DynamicComponent extends _EventComponent.default {
  constructor(props) {
    super(props);
    this.state = {
      ...props.initialState
    };
  }

  // Register once per controller identity, not on every render. A controller
  // may return an ownership-aware disposer. Legacy setters must accept null;
  // the WeakMap fallback guards registrations made through DynamicComponent.
  registerController(controller) {
    if (controller == null) return;
    if (typeof controller.setComponent !== 'function') {
      throw new TypeError('DynamicComponent controller must provide setComponent(component).');
    }

    // A rejected successor never acquired ownership. Save the previous
    // registration so failure can roll back without orphaning its live owner.
    const previous = controllerOwners.get(controller);
    const registration = {
      controller,
      dispose: undefined,
      active: true
    };
    this.controllerRegistration = registration;
    controllerOwners.set(controller, registration);
    try {
      registration.dispose = controller.setComponent(this);
    } catch (error) {
      registration.active = false;
      // Do not clobber a successful reentrant registration, resurrect a
      // released predecessor, or clear a newer registration on this instance.
      if (controllerOwners.get(controller) === registration) {
        if (previous !== null && previous !== void 0 && previous.active) controllerOwners.set(controller, previous);else controllerOwners.delete(controller);
      }
      if (this.controllerRegistration === registration) this.controllerRegistration = null;
      throw error;
    }
  }
  releaseController() {
    const registration = this.controllerRegistration;
    if (!registration) return;
    this.controllerRegistration = null;
    // Mark release before invoking user code so failed nested attempts
    // cannot restore this registration after it has already relinquished ownership.
    registration.active = false;
    const controller = registration.controller,
      dispose = registration.dispose;
    try {
      if (typeof dispose === 'function') {
        // The controller owns cleanup of this registration's resources.
        // Its disposer must not clear a newer registration owned by another caller.
        dispose();
      } else if (controllerOwners.get(controller) === registration) {
        controller.setComponent(null);
      }
    } finally {
      if (controllerOwners.get(controller) === registration) controllerOwners.delete(controller);
    }
  }
  componentDidMount() {
    this.registerController(this.props.controller);
    super.componentDidMount();
  }
  componentDidUpdate(prevProps, prevState, snapshot) {
    // Release the old controller before handing ownership to its replacement.
    if (prevProps.controller !== this.props.controller) {
      this.releaseController();
      this.registerController(this.props.controller);
    }
    super.componentDidUpdate(prevProps, prevState, snapshot);
  }
  componentWillUnmount() {
    // Do not retain unmounted instances; preserve EventComponent's lifecycle.
    try {
      this.releaseController();
    } finally {
      super.componentWillUnmount();
    }
  }

  /**
   * Renders the dynamic content based on the current state and props.
   * The actual rendering logic is delegated to the 'render' function provided via props.
   * @returns {React.ReactNode} The component UI or null if no render function is provided.
   */
  render() {
    const render = this.props.render;
    return render != null ? render(this.state, this.props) : null;
  }
}
DynamicComponent.propTypes = {
  ..._EventComponent.default.propTypes,
  initialState: _propTypes.default.shape({}),
  render: _propTypes.default.func,
  controller: _propTypes.default.shape({
    setComponent: _propTypes.default.func.isRequired
  })
};
var _default = exports.default = DynamicComponent;
//# sourceMappingURL=DynamicComponent.cjs.map
