import { invalid } from './errors.js';
import { objectFields, choice, email, text, filters } from './validation.js';

export const exchangeStates = Object.freeze(['pending', 'accepted', 'declined', 'cancelled', 'completed']);
export const CONTACT_CONSENT_VERSION = 'v1';

function revision(value) {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 1) {
    throw invalid('expected_revision', 'expected_revision must be a positive integer.');
  }
  return value;
}
function affirmed(value, field, message) {
  if (value !== true) throw invalid(field, message);
}

export function application(input, listing) {
  objectFields(input, ['expected_revision','full_quantity_confirmed','chosen_transport','contact_email','contact_consent','provider_condition_notes','provider_declared'],
    ['expected_revision','full_quantity_confirmed','chosen_transport','contact_email','contact_consent']);
  const expected_revision = revision(input.expected_revision);
  affirmed(input.full_quantity_confirmed, 'full_quantity_confirmed', 'Confirm the entire quantity shown on this listing.');
  affirmed(input.contact_consent, 'contact_consent', 'Confirm sharing this email while the exchange is accepted.');
  const chosen_transport = choice(input.chosen_transport, 'chosen_transport', ['Pickup','Delivery']);
  if (listing.transport !== 'Either' && chosen_transport !== listing.transport) {
    throw invalid('chosen_transport', 'Choose a transportation option supported by this listing.');
  }
  const result = { expected_revision, chosen_transport, contact_email: email(input.contact_email, 'contact_email'), provider_condition_notes: null, provider_declared: null };
  if (listing.kind === 'request') {
    result.provider_condition_notes = text(input.provider_condition_notes, 'provider_condition_notes', 3, 500, { multiline: true });
    affirmed(input.provider_declared, 'provider_declared', 'Confirm that the supplied material is not known or suspected to be hazardous or contaminated.');
    result.provider_declared = true;
  } else if ((input.provider_condition_notes !== undefined && input.provider_condition_notes !== null)
    || (input.provider_declared !== undefined && input.provider_declared !== null)) {
    throw invalid('provider_condition_notes', 'Supply condition details are required only when answering a material request.');
  }
  return result;
}

export function acceptance(input) {
  objectFields(input, ['expected_revision','contact_email','contact_consent'], ['expected_revision','contact_email','contact_consent']);
  affirmed(input.contact_consent, 'contact_consent', 'Confirm sharing this email while the exchange is accepted.');
  return { expected_revision: revision(input.expected_revision), contact_email: email(input.contact_email, 'contact_email') };
}

export function completion(input) {
  objectFields(input, ['transfer_confirmed'], ['transfer_confirmed']);
  affirmed(input.transfer_confirmed, 'transfer_confirmed', 'Confirm that the full material transfer has been completed.');
}

export function emptyAction(input) {
  objectFields(input, []);
}

export function exchangeFilters(input = {}) {
  objectFields(input, ['direction','state','limit','offset']);
  const direction = input.direction === undefined || input.direction === '' ? 'all' : choice(input.direction, 'direction', ['sent','received','all']);
  const state = input.state === undefined || input.state === '' ? null : choice(input.state, 'state', exchangeStates);
  const { limit, offset } = filters({ limit: input.limit, offset: input.offset });
  return { direction, state, limit, offset };
}
