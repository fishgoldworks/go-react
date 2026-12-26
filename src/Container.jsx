/**
 * MIT License
 * Copyright (c) 2024 Michael Ko.
 */

import React from 'react';
import PropTypes from 'prop-types';
import asArray from './util/asArray';
import findElementByProp from './util/findElementByProp';
import findElementsByType from './util/findElementsByType';
import EventComponent from './EventComponent';
import result from 'go-fns/result';
// Keep the merge contract without prototype-setter side effects.
import withDefaults from './internal/mergeProps';
import pickElementProps from './util/pickElementProps';

/**
 * The Container class provides convenient methods to access child elements by their key, id, index and type
 * and allows handling events on the Container.
 *
 * @example
 * <Container
 *   as="section"
 *   id="my-container"
 *   className="container"
 *   onMount={handleMount}
 * >
 *   <Item id="item1" />
 *   <Item id="item2" />
 *   <OtherItem id="item3" />
 * </Container>
 *
 * @class
 * @extends EventComponent
 * @prop {(string|React.ElementType)} [as='div'] - The type of root element to render.
 * @prop {string} [id] - The id of the root element.
 * @prop {string} [className] - The className of the root element.
 * @prop {object} [style] - The inline styles for the root element.
 * @prop {(React.ReactNode|React.ReactNode[])} [children] - The child elements to render inside the container.
 * @prop {(object|Function)} [rootProps] - Additional props or a function returning them; directly specified valid DOM props override these.
 * @prop {Function} [onMount] - A callback function invoked when the component is mounted.
 * @prop {Function} [onUnmount] - A callback function invoked when the component is about to be unmounted.
 * @prop {Function} [onUpdate] - A callback function invoked when the component is updated.
 *
 * @see EventComponent
 *
 * @author Michael Ko
 * @version 1.0.3
 */
class Container extends EventComponent {
  /**
   * Returns the child element at the specified index.
   *
   * @param {number} index - The index of the child element to retrieve.
   * @returns {(React.ReactNode|undefined)} The child element at the specified index, or undefined if not found.
   * @since 1.0.0
   */
  getChildAt(index) {
    const { children } = this.props;
    // Scalar elements/text are one child, consistent with getChildren().
    return asArray(children)[index];
  }

  /**
   * Returns a child element with the specified key.
   *
   * @param {string} key - The key of the child element to retrieve.
   * @returns {(React.ReactElement|undefined)} The child element with the specified key, or undefined if not found.
   * @since 1.0.0
   */
  getChildByKey(key) {
    return findElementByProp(this.props.children, 'key', key);
  }

  /**
   * Returns a child element with the specified id.
   *
   * @param {string} id - The id of the child element to retrieve.
   * @returns {(React.ReactElement|undefined)} The child element with the specified id, or undefined if not found.
   * @since 1.0.0
   */
  getChildById(id) {
    return findElementByProp(this.props.children, 'id', id);
  }

  /**
   * Returns all child elements of the specified type.
   *
   * @param {React.ElementType} type - The type of the child elements to retrieve.
   * @returns {React.ReactNode[]} An array of child elements of the specified type.
   * @since 1.0.0
   */
  getChildrenByType(type) {
    return findElementsByType(this.props.children, type);
  }

  /**
   * Returns the children as an array.
   *
   * @returns {React.ReactNode[]} An array of all child elements.
   * @since 1.0.0
   */
  getChildren() {
    const { children } = this.props;
    return asArray(children);
  }

  /**
   * Renders the container component with a specified root element type and its child elements.
   *
   * @returns {React.ReactElement} The rendered container component.
   * @since 1.0.0
   */
  render() {
    const { as = 'div', children, rootProps, ...restProps } = this.props;

    // A Fragment has no host node; even rootProps must not leak attributes.
    if (as === React.Fragment) return React.createElement(React.Fragment, null, children);

    const forwardedProps = pickElementProps(restProps, as);
    const baseRootProps = result(rootProps);
    let rootElemProps = withDefaults(baseRootProps, forwardedProps);
    // The merge already owns its result. Skip another whole-object copy
    // when no lifecycle fields need removing. When present, keep object rest:
    // benchmarks showed that deleting these keys slowed lifecycle-enabled cases.
    if (typeof as === 'string' && (
      'onMount' in rootElemProps || 'onUnmount' in rootElemProps ||
      'onUpdate' in rootElemProps || 'eventContext' in rootElemProps
    )) {
      // Container lifecycle/context props belong to this instance, not the
      // host DOM node. Custom component roots still receive their original props.
      const { onMount, onUnmount, onUpdate, eventContext, ...hostProps } = rootElemProps;
      rootElemProps = hostProps;
    }
    // rootProps remains an intentional unfiltered escape hatch (except
    // Container lifecycle props above), not an HTML/security sanitisation layer.
    return React.createElement(as, rootElemProps, children);
  }
}

Container.propTypes = {
  as: PropTypes.oneOfType([PropTypes.string, PropTypes.elementType]),
  id: PropTypes.string,
  className: PropTypes.string,
  style: PropTypes.shape({}),
  children: PropTypes.oneOfType([PropTypes.node, PropTypes.arrayOf(PropTypes.node)]),
  rootProps: PropTypes.oneOfType([PropTypes.shape({}), PropTypes.func]),
  onMount: PropTypes.func,
  onUnmount: PropTypes.func,
  onUpdate: PropTypes.func
};

Container.defaultProps = {
  as: 'div'
};

export default Container;
