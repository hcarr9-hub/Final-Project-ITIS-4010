export function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (value === undefined || value === null || value === false) continue;
    if (key === 'class') node.className = value;
    else if (key === 'text') node.textContent = value;
    else if (key === 'checked' || key === 'disabled' || key === 'hidden' || key === 'required') node[key] = Boolean(value);
    else if (key === 'value') node.value = value;
    else node.setAttribute(key, value === true ? '' : String(value));
  }
  for (const child of children.flat()) {
    if (child === null || child === undefined || child === false) continue;
    node.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return node;
}
export function link(text, href, className = '') {
  return el('a', { href, class: className }, text);
}
export function button(text, className = 'button secondary', type = 'button') {
  return el('button', { type, class: className }, text);
}
export function heading(eyebrow, title, subtitle, actions = null) {
  return el('div', { class: 'page-heading' },
    el('div', {}, el('p', { class: 'eyebrow' }, eyebrow), el('h1', { tabindex: '-1' }, title), subtitle ? el('p', { class: 'page-subtitle' }, subtitle) : null), actions);
}
export function field({ name, label, type = 'text', value = '', hint = '', required = false, options, full = false, rows = 4, ...attributes }) {
  const id = `field-${name}`;
  let control;
  if (options) {
    control = el('select', { id, name, required, ...attributes }, options.map(option => {
      const [optionValue, text] = Array.isArray(option) ? option : [option, option];
      return el('option', { value: optionValue }, text);
    }));
    control.value = value;
  } else if (type === 'textarea') {
    control = el('textarea', { id, name, required, rows, ...attributes });
    control.value = value;
  } else {
    control = el('input', { id, name, type, required, value, ...attributes });
  }
  const message = el('span', { id: `${id}-error`, class: 'field-error', hidden: true });
  const descriptionIds = [`${id}-error`];
  const wrap = el('div', { class: `field${full ? ' field-full' : ''}` }, el('label', { for: id }, label), control);
  if (hint) {
    wrap.append(el('span', { id: `${id}-hint`, class: 'field-hint' }, hint));
    descriptionIds.push(`${id}-hint`);
  }
  wrap.append(message);
  control.setAttribute('aria-describedby', descriptionIds.join(' '));
  return { wrap, control };
}
export function checkbox(name, label, checked = false) {
  const control = el('input', { id: `field-${name}`, type: 'checkbox', name, checked, 'aria-describedby': `field-${name}-error` });
  const wrap = el('div', { class: 'field field-full' },
    el('label', { class: 'check-label', for: `field-${name}` }, control, el('span', {}, label)),
    el('span', { id: `field-${name}-error`, class: 'field-error', hidden: true }));
  return { control, wrap };
}
export function formErrorBox() {
  return el('div', { class: 'error-summary', role: 'alert', tabindex: '-1', hidden: true });
}
export function clearErrors(form, summary) {
  summary.hidden = true;
  summary.replaceChildren();
  for (const error of form.querySelectorAll('.field-error')) { error.hidden = true; error.textContent = ''; }
  for (const input of form.querySelectorAll('[aria-invalid]')) input.removeAttribute('aria-invalid');
}
export function showErrors(form, summary, message, fields = {}) {
  clearErrors(form, summary);
  summary.append(el('strong', {}, message));
  for (const [name, error] of Object.entries(fields)) {
    const input = form.elements.namedItem(name);
    const text = Array.isArray(error) ? error.join(' ') : String(error);
    if (!input || !input.id) continue;
    input.setAttribute('aria-invalid', 'true');
    const messageNode = form.querySelector(`#${input.id}-error`);
    if (messageNode) { messageNode.textContent = text; messageNode.hidden = false; }
  }
  summary.hidden = false;
  summary.focus();
}
export function errorMessage(error) {
  if (error.status === 429 && error.retryAfter) return `${error.message} Try again in ${error.retryAfter} seconds.`;
  if (error.status === 409) return `${error.message} Reload the current details before trying again.`;
  return error.message || 'This action could not be completed.';
}
export function textLength(value) { return Array.from(value.trim()).length; }
export function lengthError(value, min, max, label) {
  const length = textLength(value);
  return length < min || length > max ? `${label} must contain ${min}–${max} characters.` : null;
}
export const materialClass = material => ({ Dirt: 'dirt', Gravel: 'gravel', Topsoil: 'topsoil', Sand: 'sand', 'Clean fill': 'fill' }[material] || 'dirt');
export const formatQuantity = quantity => new Intl.NumberFormat('en-US', { maximumSignificantDigits: 21 }).format(quantity);
export const prettyStatus = state => ({ open: 'Open', reserved: 'Reserved', closed: 'Closed', withdrawn: 'Withdrawn', pending: 'Pending', accepted: 'Accepted', declined: 'Declined', cancelled: 'Cancelled', completed: 'Completed' }[state] || state);
