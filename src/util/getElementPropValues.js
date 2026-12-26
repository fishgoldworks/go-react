/**
 * MIT License
 * Copyright (c) 2024 Michael Ko.
 */

import React from 'react';
import asArray from './asArray';
import getElementPropValue from './getElementPropValue';

/**
 * Retrieves the values of a specified property from an array of React elements.
 * Handles special React props ("key" and "ref") separately, collecting their values directly.
 * For other props, it collects the values from the elements' props objects.
 *
 * @param {(Array|*)} elements - The array of React elements from which to retrieve the property values.
 * @param {string} propName - The name of the property whose values are to be retrieved.
 * @returns {Array} An array of values for the specified property from the valid React elements.
 *
 * @author Michael Ko
 * @version 1.0.1
 */
export default function getElementPropValues(elements, propName) {
  const values = [];

  if (elements !== null && elements !== undefined) {
    elements = asArray(elements);
    const elems = elements.filter(React.isValidElement);

    elems.forEach((elem) => {
      values.push(getElementPropValue(elem, propName));
    });
  }
  return values;
}
