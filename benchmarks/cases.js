const path = require('node:path');
const { createRequire } = require('node:module');
module.exports = function cases(React, renderToStaticMarkup) {
const e = React.createElement;
const flat = Array.from({ length: 512 }, (_, i) => e(i % 4 ? 'span' : 'i', { key: i, i, title: 'row-' + i, active: i % 2 === 0 }));
let nested = flat;
for (let i = 0; i < 24; i++) nested = e('section', { key: 'group-' + i }, [nested, flat[i]]);
const tagProps = Object.fromEntries(['id','title','className','onClick','data-test','aria-label','defaultChecked','min','max','step','capture','form','controls','viewBox','applicationState','componentId','theme','children'].map((k, i) => [k, i]));
const base = Object.fromEntries(Array.from({length: 32}, (_, i) => ['prop' + i, i]));
const forced = Object.fromEntries(Object.keys(base).map((key, i) => [key, i % 2 === 0]));
const caller = Object.fromEntries(Object.keys(base).map((key, i) => [key, i + 100]));
function View(props) { return e('output', null, Object.values(props).filter(value => typeof value === 'number').join(',')); }
function ChildView({ children }) { return children; }
const enhancedChildren = flat.slice(0, 64);
const wideChildren = Array.from({ length: 64 }, (_, i) => e('div', { ...base, key: i, i }));
const cases = [
  { name: 'search/type/flat-512', group: 'search', make: api => () => api.findElementsByType(flat, 'span') },
  { name: 'search/predicate/flat-512', group: 'search', make: api => () => api.findElements(flat, child => child.props.active) },
  { name: 'search/props/flat-512', group: 'search', make: api => () => api.findElementsByProps(flat, { active: true }) },
  { name: 'search/first/first-slot', group: 'search', make: api => () => api.findElement(flat, child => child.props.i === 0) },
  { name: 'search/first/last-slot', group: 'search', make: api => () => api.findElementByProp(flat, 'i', 511) },
  { name: 'search/type/deep-24', group: 'search', make: api => () => api.findElementsByType(nested, 'span', { deep: true }) },
  { name: 'search/type/generator-512', group: 'search', make: api => () => api.findElementsByType((function* () { yield* flat; })(), 'span') },
  { name: 'enhancer/format-children-64', group: 'enhancer', make: (api, root) => { const m = createRequire(path.join(root, 'package.json'))('./dist/modules/createEnhancer.cjs'); const context = { options: { defaultChildProps: { title: 'default', className: 'row' }, forcedChildProps: { 'data-enhanced': true } } }; return () => m.defaultFormatChildren(enhancedChildren, context); } },
  { name: 'enhancer/format-wide-children-64', group: 'enhancer', make: (api, root) => { const m = createRequire(path.join(root, 'package.json'))('./dist/modules/createEnhancer.cjs'); const context = { options: { defaultChildProps: { title: 'default', className: 'row' }, forcedChildProps: { 'data-enhanced': true } } }; return () => m.defaultFormatChildren(wideChildren, context); } },
  { name: 'injector/ssr-policy-32', group: 'injector', make: api => { const Component = api.createInjector({ dataSource: base, overrideUserProps: forced })(View, Object.keys(base)); return () => renderToStaticMarkup(e(Component, caller)); } },
  { name: 'enhancer/ssr-children-64', group: 'enhancer', make: api => { const Component = api.createEnhancer()(ChildView, undefined, { defaultChildProps: { className: 'row' }, forcedChildProps: { 'data-enhanced': true } }); return () => renderToStaticMarkup(e(Component, null, enhancedChildren)); } },
  { name: 'container/render-host', group: 'container', make: api => { const instance = new api.Container({ ...tagProps, as: 'input' }); return () => instance.render(); } },
  { name: 'container/render-with-lifecycle', group: 'container', make: api => { const instance = new api.Container({ ...tagProps, as: 'input', onMount() {}, onUpdate() {}, onUnmount() {}, eventContext: {} }); return () => instance.render(); } },
  { name: 'control/injector-boolean-ssr', group: 'shared-merge control', make: api => { const Component = api.createInjector({ dataSource: base, overrideUserProps: true })(View, Object.keys(base)); return () => renderToStaticMarkup(e(Component, caller)); } },
  { name: 'control/factory-ssr', group: 'shared-merge control', make: api => { const Component = api.createFactory({ default: View }); return () => renderToStaticMarkup(e(Component, caller)); } },
  { name: 'control/dom-props', group: 'unchanged control', make: api => () => api.pickValidDomProps(tagProps, 'input') },
  { name: 'control/prop-values-512', group: 'unchanged control', make: api => () => api.getElementPropValues(flat, 'title') },
];

return cases;
};
