import { invalid } from './errors.js';
import { AREA_IDS } from './areas.js';

export const materials = Object.freeze(['Dirt', 'Gravel', 'Topsoil', 'Sand', 'Clean fill']);
export const transportOptions = Object.freeze(['Pickup', 'Delivery', 'Either']);
export const contactPreferences = Object.freeze(['ask_each_time', 'prefill_account_email']);
export const listingStatuses = Object.freeze(['open', 'reserved', 'closed', 'withdrawn']);
const listingFields = ['kind', 'material', 'quantity', 'title', 'area_id', 'transport', 'description', 'condition_notes', 'material_declared'];

export function objectFields(input, allowed, required = []) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw invalid(null, 'A JSON object is required.');
  for (const key of Object.keys(input)) {
    if (!allowed.includes(key)) throw invalid(key, `Unexpected field: ${key}.`);
  }
  for (const key of required) if (!Object.hasOwn(input, key)) throw invalid(key, `${key} is required.`);
  return input;
}

export function text(value, field, min, max, { multiline = false } = {}) {
  if (typeof value !== 'string' || !value.isWellFormed()) throw invalid(field, `${field} must be text.`);
  const result = value.trim();
  const length = [...result].length;
  const controls = multiline ? /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/ : /[\u0000-\u001f\u007f]/;
  if (length < min || length > max || controls.test(result)) throw invalid(field, `${field} must contain ${min}–${max} characters and no unsupported control characters.`);
  return result;
}

export function choice(value, field, allowed) {
  if (!allowed.includes(value)) throw invalid(field, `Choose a supported ${field.replaceAll('_', ' ')}.`);
  return value;
}

export function identifier(value, field = 'id') {
  if (typeof value === 'string' && /^[1-9][0-9]*$/.test(value)) value = Number(value);
  if (!Number.isSafeInteger(value) || value < 1) throw invalid(field, `${field} must be a positive integer.`);
  return value;
}

export function email(value, field = 'email') {
  if (typeof value !== 'string') throw invalid(field, 'Enter a valid email address.');
  const result = value.trim();
  // Deliberately documented ASCII subset; no quoted local parts or internationalized domains.
  const parts = result.split('@');
  const local = parts[0];
  const domain = parts[1];
  const validLocal = local && local.length <= 64 && /^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+$/.test(local)
    && !local.startsWith('.') && !local.endsWith('.') && !local.includes('..');
  const validDomain = domain && domain.length <= 253 && domain.includes('.') && domain.split('.').every(label =>
    label.length >= 1 && label.length <= 63 && /^[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?$/.test(label));
  if (result.length > 254 || parts.length !== 2 || !validLocal || !validDomain || /[^\x21-\x7e]/.test(result)) throw invalid(field, 'Enter a valid ASCII email address, such as name@example.test.');
  return result;
}

export function password(value) {
  if (typeof value !== 'string' || !value.isWellFormed() || [...value].length < 15 || [...value].length > 128 || Buffer.byteLength(value, 'utf8') > 512) {
    throw invalid('password', 'Use a password of 15–128 characters (at most 512 UTF-8 bytes).');
  }
  return value; // Intentionally retain whitespace, case and exact Unicode representation.
}

export function registration(input) {
  objectFields(input, ['email', 'password', 'display_name'], ['email', 'password', 'display_name']);
  return { email: email(input.email), password: password(input.password), display_name: text(input.display_name, 'display_name', 2, 60) };
}

export function credentials(input) {
  objectFields(input, ['email', 'password'], ['email', 'password']);
  return { email: email(input.email), password: password(input.password) };
}

export function profile(input) {
  objectFields(input, ['display_name', 'contact_preference']);
  if (!Object.keys(input).length) throw invalid(null, 'Provide at least one profile field.');
  const result = {};
  if (Object.hasOwn(input, 'display_name')) result.display_name = text(input.display_name, 'display_name', 2, 60);
  if (Object.hasOwn(input, 'contact_preference')) result.contact_preference = choice(input.contact_preference, 'contact_preference', contactPreferences);
  return result;
}

export function listing(input) {
  objectFields(input, listingFields, ['kind', 'material', 'quantity', 'title', 'area_id', 'transport']);
  const kind = choice(input.kind, 'kind', ['offer', 'request']);
  const quantity = input.quantity;
  if (typeof quantity !== 'number' || !Number.isFinite(quantity) || quantity < 0.01 || quantity > 100000) throw invalid('quantity', 'Quantity must be a number from 0.01 to 100,000 cubic yards.');
  const result = {
    kind, material: choice(input.material, 'material', materials), quantity,
    title: text(input.title, 'title', 3, 80), area_id: choice(input.area_id, 'area_id', AREA_IDS),
    transport: choice(input.transport, 'transport', transportOptions),
    description: text(input.description === undefined ? '' : input.description, 'description', 0, 500, { multiline: true }),
    condition_notes: null, material_declared: null
  };
  if (kind === 'offer') {
    result.condition_notes = text(input.condition_notes, 'condition_notes', 3, 500, { multiline: true });
    if (input.material_declared !== true) throw invalid('material_declared', 'Confirm that the material is not known or suspected to be hazardous or contaminated.');
    result.material_declared = true;
  } else if ((input.condition_notes !== undefined && input.condition_notes !== null) || (input.material_declared !== undefined && input.material_declared !== null)) {
    throw invalid('condition_notes', 'A request describes material needed; supply conditions belong to the future provider application.');
  }
  return result;
}

export function listingPatch(input, current) {
  objectFields(input, [...listingFields.filter(field => field !== 'kind'), 'expected_revision'], ['expected_revision']);
  const expected_revision = identifier(input.expected_revision, 'expected_revision');
  const next = {};
  for (const key of listingFields) next[key] = Object.hasOwn(input, key) ? input[key] : current[key];
  if (next.kind === 'offer' && !Object.hasOwn(input, 'material_declared')) {
    next.material_declared = current.material_declared === 1 ? true : current.material_declared;
  }
  const value = listing(next);
  // A prior declaration does not cover a different material or condition.
  // Compare normalized values so trimming alone does not require reaffirmation.
  if (value.kind === 'offer' && (value.material !== current.material || value.condition_notes !== current.condition_notes)
      && input.material_declared !== true) {
    throw invalid('material_declared', 'Confirm the material declaration again after changing the material or its condition.');
  }
  return { expected_revision, value };
}

function numericQuery(value, key, min, max, integer = false) {
  if (typeof value === 'string' && /^(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(value)) value = Number(value);
  if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max || (integer && !Number.isInteger(value))) throw invalid(key, `${key} must be ${integer ? 'an integer' : 'a number'} from ${min} to ${max}.`);
  return value;
}

export function filters(input = {}, { owned = false } = {}) {
  objectFields(input, ['q', 'kind', 'material', 'transport', 'area_id', 'origin_area_id', 'radius_miles', 'min_quantity', 'max_quantity', 'limit', 'offset', ...(owned ? ['status'] : [])]);
  const result = { limit: 20, offset: 0 };
  for (const [key, value] of Object.entries(input)) {
    if (value === '' || value === undefined) continue;
    switch (key) {
      case 'q': result.q = text(value, 'q', 0, 100); break;
      case 'kind': result.kind = choice(value, key, ['offer', 'request']); break;
      case 'material': result.material = choice(value, key, materials); break;
      case 'transport': result.transport = choice(value, key, transportOptions); break;
      case 'area_id': case 'origin_area_id': result[key] = choice(value, key, AREA_IDS); break;
      case 'radius_miles':
        result.radius_miles = numericQuery(value, key, 0, 250);
        if (result.radius_miles <= 0) throw invalid(key, 'Radius must be greater than zero and at most 250 miles.');
        break;
      case 'status': result.status = choice(value, key, listingStatuses); break;
      case 'min_quantity': case 'max_quantity': result[key] = numericQuery(value, key, 0.01, 100000); break;
      case 'limit': result.limit = numericQuery(value, key, 1, 50, true); break;
      case 'offset': result.offset = numericQuery(value, key, 0, 1000000, true); break;
    }
  }
  if (result.min_quantity !== undefined && result.max_quantity !== undefined && result.min_quantity > result.max_quantity) throw invalid('min_quantity', 'Minimum quantity cannot exceed maximum quantity.');
  if (result.radius_miles !== undefined && !result.origin_area_id) throw invalid('origin_area_id', 'Choose an origin area when filtering by distance.');
  return result;
}
