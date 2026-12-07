import { ApiError, getSession, request } from './api.js';
import { el, link, button, heading, field, checkbox, formErrorBox, clearErrors, showErrors,
  errorMessage, lengthError, formatQuantity, prettyStatus } from './ui.js';

const states = ['pending', 'accepted', 'declined', 'cancelled', 'completed'];
const terminal = new Set(['declined', 'cancelled', 'completed']);

function sameIdentity(session) {
  const current = getSession();
  return Boolean(session.user && current.user?.id === session.user.id && current.csrf_token === session.csrf_token);
}
function assertCurrent(session, signal) {
  if (signal.aborted || !sameIdentity(session)) throw new DOMException('This view is no longer current.', 'AbortError');
}
function contactFields(user) {
  const email = field({ name: 'contact_email', label: 'Your email for this exchange', type: 'email', required: true,
    value: user.contact_preference === 'prefill_account_email' ? user.email : '', maxlength: 254,
    autocomplete: 'email', spellcheck: 'false', autocapitalize: 'none', full: true,
    hint: 'Use a fictional .test address for this demo. Contact addresses are not verified.' });
  const consent = checkbox('contact_consent', 'Share this email with the other participant only while this exchange is accepted.', false);
  return { email, consent };
}
function clearContactInputs(form) {
  const email = form.elements.namedItem('contact_email');
  const consent = form.elements.namedItem('contact_consent');
  if (email) email.value = '';
  if (consent) consent.checked = false;
}
function contactErrors(fields, validEmail) {
  const errors = {};
  if (!validEmail(fields.email.control.value.trim())) errors.contact_email = 'Enter a valid contact email, up to 254 characters.';
  if (!fields.consent.control.checked) errors.contact_consent = 'Choose whether to share this email before continuing.';
  return errors;
}
function needsRecheck(error) {
  return error.status === 409 || error.status === 0 || error.status >= 500 || error.code === 'BAD_RESPONSE';
}
function exchangeBadge(state) {
  return el('span', { class: `exchange-badge exchange-${states.includes(state) ? state : 'pending'}` }, prettyStatus(state));
}
function termsPanel(item, transport, { exchange = null, title = 'The whole listing, clearly agreed.' } = {}) {
  const panel = el('section', { class: 'exchange-terms', 'aria-label': 'Listing terms' },
    el('p', { class: 'eyebrow' }, item.kind === 'offer' ? 'MATERIAL OFFER' : 'WANTED MATERIAL'),
    el('h2', {}, title), el('h3', {}, item.title),
    el('p', { class: 'exchange-amount' }, `${formatQuantity(item.quantity)} `, el('span', {}, 'yd³')),
    el('dl', { class: 'exchange-facts' },
      [['Material', item.material], ['Demo area', item.area?.label || item.area_id],
        ['Transportation', transport || (item.transport === 'Either' ? 'Choose pickup or delivery' : item.transport)],
        ['Listing terms revision', String(exchange?.listing_revision ?? item.revision)]].map(([name, value]) =>
        el('div', {}, el('dt', {}, name), el('dd', {}, value)))),
    el('p', { class: 'inline-note' }, item.kind === 'offer'
      ? `The applicant agrees to receive all ${formatQuantity(item.quantity)} yd³ from this offer.`
      : `The applicant agrees to provide all ${formatQuantity(item.quantity)} yd³ for this request.`),
    el('p', { class: 'exchange-small' }, 'Quantities are estimates. Pickup means the recipient collects; delivery means the provider brings the material. Any transportation costs are arranged outside DirtDrop.'));
  if (item.is_demo) panel.append(el('p', { class: 'exchange-small' }, 'This is a marked fictional demo listing.'));
  if (item.description) panel.append(el('h3', {}, 'Listing description'), el('p', { class: 'preserve-lines' }, item.description));
  const notes = item.kind === 'offer' ? item.condition_notes : exchange?.provider_condition_notes;
  if (notes) panel.append(el('h3', {}, 'Provider’s material condition'), el('p', { class: 'preserve-lines' }, notes),
    el('p', { class: 'exchange-small' }, 'The provider declares no known or suspected contamination. This is self-reported; DirtDrop does not inspect or certify material suitability.'));
  return panel;
}

export function createExchangeUI({ navigate, refresh, setFlash, pagination, rangeText, paramsFor, setFormBusy, validEmail, formattedDate }) {
  // Only the current view owns contact DOM. No contact payload is retained in a cache or store.
  let activePrivateView = null;
  let activeDetail = null;

  function clearPrivateView() {
    activePrivateView?.clear();
    activePrivateView = null;
    activeDetail = null;
  }
  function bindPrivateView(signal, clear) {
    const view = { clear };
    activePrivateView = view;
    signal.addEventListener('abort', () => {
      clear();
      if (activePrivateView === view) activePrivateView = null;
    }, { once: true });
  }
  function goWithMessage(path, message, error = false) {
    setFlash(message, error);
    navigate(path, { replace: true });
  }

  async function applicationView(id, signal) {
    const session = getSession();
    const item = await request(`/api/listings/${id}`, { signal });
    assertCurrent(session, signal);
    if (item.owner_id === session.user.id) throw new ApiError('You cannot apply to your own listing. Review received applications in My exchanges.', 403);
    if (item.status !== 'open') throw new ApiError('This listing is no longer open for applications.', 409);
    document.title = 'Apply for an exchange · DirtDrop';
    const container = el('div', {}, heading('ONE LISTING · ONE COMPLETE EXCHANGE', item.kind === 'offer' ? 'Give this material a new home.' : 'Help this project take shape.',
      'Review the full quantity and material conditions. Sending an application does not reserve the listing.'));
    const form = el('form', { class: 'form-panel', novalidate: true });
    const summary = formErrorBox();
    const fullQuantity = checkbox('full_quantity_confirmed', item.kind === 'offer'
      ? `I agree to receive the entire ${formatQuantity(item.quantity)} yd³ offered.`
      : `I agree to provide the entire ${formatQuantity(item.quantity)} yd³ requested.`, false);
    const choices = item.transport === 'Either' ? ['Pickup', 'Delivery'] : [item.transport];
    const transport = field({ name: 'chosen_transport', label: 'Agreed transportation', required: true, full: true,
      options: [['', 'Choose transportation'], ...choices.map(value => [value, value === 'Pickup' ? 'Pickup — recipient collects' : 'Delivery — provider brings material'])] });
    const grid = el('div', { class: 'form-grid' }, fullQuantity.wrap, transport.wrap);
    let condition;
    let declaration;
    if (item.kind === 'request') {
      condition = field({ name: 'provider_condition_notes', label: 'Condition of the material you will provide', type: 'textarea', required: true,
        maxlength: 1000, full: true, hint: '3–500 characters. Do not include contact details or exact addresses.' });
      declaration = checkbox('provider_declared', 'I confirm the material I will provide is not known or suspected to be hazardous or contaminated.', false);
      condition.control.addEventListener('input', () => { declaration.control.checked = false; });
      grid.append(el('div', { class: 'form-divider' }, el('h2', {}, 'Describe what you will provide.')), condition.wrap, declaration.wrap);
    }
    const contact = contactFields(session.user);
    grid.append(el('div', { class: 'form-divider' }, el('h2', {}, 'A contact choice for this exchange.'),
      el('p', {}, 'Your chosen email stays hidden while the application is pending. The owner must also consent before accepting.')),
    contact.email.wrap, contact.consent.wrap);
    const submit = button('Send exchange application', 'button primary', 'submit');
    form.append(el('p', { class: 'form-intro' }, 'All fields are required. Every confirmation starts unchecked.'), summary, grid,
      el('p', { class: 'inline-note' }, 'Only this target listing is involved. Your other offers and requests stay unchanged; review them separately if they describe the same material.'),
      el('div', { class: 'form-footer' }, link('Back to listing', `#/listings/${item.id}`, 'button ghost'), submit));
    bindPrivateView(signal, () => clearContactInputs(form));
    form.addEventListener('submit', async event => {
      event.preventDefault();
      if (form.dataset.busy === 'true' || signal.aborted || !sameIdentity(session)) return;
      clearErrors(form, summary);
      const errors = contactErrors(contact, validEmail);
      if (!fullQuantity.control.checked) errors.full_quantity_confirmed = 'Confirm the full listed quantity before applying.';
      if (!choices.includes(transport.control.value)) errors.chosen_transport = 'Choose an available transportation option.';
      if (condition) {
        const conditionError = lengthError(condition.control.value, 3, 500, 'Material condition');
        if (conditionError) errors.provider_condition_notes = conditionError;
        if (!declaration.control.checked) errors.provider_declared = 'Confirm the material declaration before applying.';
      }
      if (Object.keys(errors).length) return showErrors(form, summary, 'Please check the highlighted fields.', errors);
      const data = { expected_revision: item.revision, full_quantity_confirmed: true, chosen_transport: transport.control.value,
        contact_email: contact.email.control.value.trim(), contact_consent: true };
      if (condition) { data.provider_condition_notes = condition.control.value.trim(); data.provider_declared = true; }
      setFormBusy(form, submit, true, 'Send exchange application', 'Sending application…');
      try {
        const exchange = await request(`/api/listings/${item.id}/applications`, { method: 'POST', data });
        clearContactInputs(form);
        if (!signal.aborted && sameIdentity(session) && form.isConnected) goWithMessage(`/exchanges/${exchange.id}`, 'Application sent. It is pending the listing owner’s decision.');
      } catch (error) {
        if (signal.aborted || !sameIdentity(session) || !form.isConnected) return;
        if (error.status === 404 || error.status === 401) {
          clearContactInputs(form);
          goWithMessage('/exchanges?direction=sent', `${error.message} Your sent applications are being reloaded.`, true);
        } else if (needsRecheck(error)) {
          clearContactInputs(form);
          if (error.status === 409) goWithMessage(`/listings/${item.id}`, `${error.message} Current listing details are being reloaded. Check My exchanges before applying again.`, true);
          else goWithMessage('/exchanges?direction=sent', 'The application outcome could not be confirmed. Your sent applications are being reloaded; review them before applying again.', true);
        } else showErrors(form, summary, errorMessage(error), error.fields);
      } finally { setFormBusy(form, submit, false, 'Send exchange application', ''); }
    });
    container.append(el('div', { class: 'exchange-layout' }, form, termsPanel(item)));
    return container;
  }

  async function listView(params, signal) {
    const session = getSession();
    const query = paramsFor(params, ['direction', 'state', 'limit', 'offset']);
    const result = await request(`/api/me/exchanges?${query}`, { signal });
    assertCurrent(session, signal);
    document.title = 'My exchanges · DirtDrop';
    const container = el('div', {}, heading('YOUR EXCHANGE DESK', 'From good material to a good match.',
      'Review applications, coordinate accepted exchanges and keep a record of completed transfers.',
      el('div', { class: 'page-actions' }, link('My listings', '#/dashboard', 'button secondary'))));
    const directions = [['all', 'All exchanges'], ['received', 'Received'], ['sent', 'Sent']];
    const selected = query.get('direction') || 'all';
    container.append(el('nav', { class: 'exchange-tabs', 'aria-label': 'Exchange direction' }, directions.map(([value, label]) => {
      const next = new URLSearchParams(query);
      next.set('direction', value);
      next.delete('offset');
      const a = link(label, `#/exchanges?${next}`, 'exchange-tab');
      if (selected === value) a.setAttribute('aria-current', 'page');
      return a;
    })));
    const form = el('form', { class: 'dashboard-filter', 'aria-label': 'Filter exchanges' });
    form.append(field({ name: 'state', label: 'Exchange status', value: query.get('state') || '', options: [['', 'All statuses'], ...states.map(state => [state, prettyStatus(state)])] }).wrap,
      button('Update view', 'button secondary', 'submit'));
    form.addEventListener('submit', event => {
      event.preventDefault();
      const next = new URLSearchParams(query);
      next.delete('offset');
      const state = new FormData(form).get('state');
      if (state) next.set('state', state); else next.delete('state');
      navigate(`/exchanges${next.size ? `?${next}` : ''}`);
    });
    container.append(form, el('div', { class: 'results-heading' }, el('h2', {}, selected === 'received' ? 'Applications to your listings' : selected === 'sent' ? 'Applications you sent' : 'Your exchanges'),
      el('p', { class: 'results-count', role: 'status' }, rangeText(result).replaceAll('posts', 'exchanges').replace(/\bpost\b/g, 'exchange'))));
    if (result.items.length) {
      const list = el('div', { class: 'exchange-list' });
      for (const exchange of result.items) {
        const item = exchange.listing_snapshot;
        const owner = exchange.owner_id === session.user.id;
        list.append(el('article', { class: 'exchange-card' },
          el('div', { class: 'exchange-card-main' },
            el('div', { class: 'exchange-card-labels' }, exchangeBadge(exchange.state), el('span', { class: 'exchange-direction' }, owner ? 'Received application' : 'Sent application')),
            el('h3', {}, link(item.title, `#/exchanges/${exchange.id}`, 'card-title')),
            el('p', {}, `${formatQuantity(item.quantity)} yd³ · ${item.material} · ${exchange.chosen_transport}`),
            el('p', { class: 'exchange-small' }, owner ? `Applicant: ${exchange.applicant_display_name}` : `Listing owner: ${exchange.owner_display_name}`)),
          el('div', { class: 'exchange-card-end' }, el('time', { datetime: exchange.updated_at }, formattedDate(exchange.updated_at)),
            link('Review exchange →', `#/exchanges/${exchange.id}`, 'button secondary small'))));
      }
      container.append(list);
    } else container.append(el('div', { class: 'empty-state' }, el('h2', {}, result.total ? 'This page is now empty.' : 'No exchanges in this view.'),
      el('p', {}, result.total ? 'Return to the first page to see the current matching exchanges.' : 'Try another status, browse a listing to apply, or share a listing of your own.'),
      el('div', { class: 'actions' }, link('All exchanges', '#/exchanges', 'button secondary'), link('Browse material', '#/browse', 'button primary'))));
    container.append(pagination(result, query, '/exchanges'), el('p', { class: 'account-hint' }, 'Contact emails appear only inside an accepted exchange. Completed, cancelled and declined exchanges keep their terms and history without contact details.'));
    return container;
  }

  async function detailView(id, signal) {
    const session = getSession();
    const exchange = await request(`/api/exchanges/${id}`, { signal });
    assertCurrent(session, signal);
    const item = exchange.listing_snapshot;
    const owner = exchange.owner_id === session.user.id;
    const permissions = exchange.permissions || {};
    document.title = `${prettyStatus(exchange.state)} exchange · DirtDrop`;
    const container = el('div', {}, el('nav', { class: 'breadcrumb', 'aria-label': 'Breadcrumb' }, link('My exchanges', '#/exchanges'), el('span', { 'aria-hidden': 'true' }, '/'), el('span', {}, `Exchange ${exchange.id}`)),
      heading('THE NEXT STEP, TOGETHER', item.title, `Exchange #${exchange.id} · ${owner ? `Application from ${exchange.applicant_display_name}` : `Listing owned by ${exchange.owner_display_name}`}`));
    const descriptions = {
      pending: owner ? 'Review the full terms and choose whether to accept. The listing is still open.' : 'Your application is waiting for the listing owner. The material has not been reserved.',
      accepted: 'The whole target listing is reserved. Coordinate the transfer outside DirtDrop using the consented emails below.',
      declined: 'This application was declined. It cannot be accepted or reopened.',
      cancelled: 'This exchange was cancelled. It cannot be reopened; a new application is needed for a new agreement.',
      completed: 'The listing owner recorded the full transfer as complete. The target listing is closed.'
    };
    container.append(el('section', { class: `exchange-status-panel status-${exchange.state}`, 'aria-label': 'Current exchange status' }, exchangeBadge(exchange.state),
      el('p', {}, descriptions[exchange.state] || 'Refresh this exchange to check its current status.'),
      exchange.terminal_reason ? el('p', { class: 'exchange-small' }, `Recorded reason: ${String(exchange.terminal_reason).replaceAll('_', ' ')}.`) : null));
    const left = el('div', {}, termsPanel(item, exchange.chosen_transport, { exchange, title: 'The terms of this exchange.' }),
      el('p', { class: 'inline-note' }, 'This agreement affects one target listing only. Other offers or requests remain unchanged; review them if they describe the same material.'));
    const right = el('div', { class: 'exchange-sidebar' });
    const contacts = el('section', { class: 'contact-panel', 'aria-labelledby': 'contact-heading' }, el('h2', { id: 'contact-heading' }, 'Contact & coordination'));
    const contactBody = el('div', { class: 'contact-body', 'aria-live': 'polite' });
    contacts.append(contactBody, el('p', { class: 'exchange-small' }, 'Emails and material descriptions are unverified. The app stops displaying contacts when an accepted exchange ends; information already copied cannot be recalled.'));
    right.append(contacts);
    let contactVersion = 0;
    let contactController = null;
    let mutating = false;
    let cleared = false;
    const actionForms = [];
    function live() { return !cleared && !signal.aborted && sameIdentity(session) && container.isConnected; }
    function hideContacts(message = 'Contact details are hidden. Refresh the exchange to check its current state.') {
      contactVersion += 1;
      contactController?.abort();
      contactController = null;
      contactBody.replaceChildren(el('p', {}, message));
      if (exchange.state === 'accepted' && !cleared && !signal.aborted) {
        const reload = button('Refresh exchange', 'button secondary small');
        reload.addEventListener('click', () => refresh());
        contactBody.append(reload);
      }
    }
    function clear() {
      cleared = true;
      hideContacts('Contact details cleared.');
      for (const form of actionForms) clearContactInputs(form);
      if (activeDetail?.element === container) activeDetail = null;
    }
    bindPrivateView(signal, clear);
    async function loadContacts() {
      if (!live() || document.hidden || exchange.state !== 'accepted' || mutating) return;
      hideContacts('Checking accepted contact access…');
      const version = contactVersion;
      const controller = new AbortController();
      contactController = controller;
      const stillCurrent = () => live() && !document.hidden && !controller.signal.aborted && contactVersion === version && !mutating;
      try {
        const result = await request(`/api/exchanges/${exchange.id}/contacts`, { signal: controller.signal });
        if (!stillCurrent()) return;
        // Recheck after the contact response: an overlapping terminal action must not revive emails.
        const latest = await request(`/api/exchanges/${exchange.id}`, { signal: controller.signal });
        if (!stillCurrent()) return;
        if (latest.state !== 'accepted') {
          hideContacts('Contact access changed. Reloading the current exchange…');
          refresh();
          return;
        }
        if (!result.contacts) {
          hideContacts('Contact details are unavailable. Refresh the exchange before coordinating.');
          return;
        }
        const values = result.contacts;
        if (typeof values.owner_email !== 'string' || typeof values.applicant_email !== 'string') throw new ApiError('Contact details could not be read. Refresh the exchange.', 0, 'BAD_RESPONSE');
        contactBody.replaceChildren(el('dl', { class: 'contact-addresses' },
          el('div', {}, el('dt', {}, `Listing owner · ${exchange.owner_display_name}`), el('dd', {}, values.owner_email)),
          el('div', {}, el('dt', {}, `Applicant · ${exchange.applicant_display_name}`), el('dd', {}, values.applicant_email))),
        el('p', { class: 'exchange-small' }, 'These are the emails chosen for this exchange. Profile changes do not replace them.'));
      } catch (error) {
        if (error.name !== 'AbortError' && stillCurrent()) hideContacts(errorMessage(error));
      }
    }
    if (exchange.state === 'pending') hideContacts('Emails stay hidden while this application is pending. Both participants must consent before acceptance.');
    else if (terminal.has(exchange.state)) hideContacts('This exchange has ended. Contact emails are no longer available through DirtDrop.');
    else hideContacts('Contact details will be checked when this view opens.');
    async function revalidate() {
      if (!live() || document.hidden || mutating) return;
      contactController?.abort();
      const version = ++contactVersion;
      const controller = new AbortController();
      contactController = controller;
      try {
        const latest = await request(`/api/exchanges/${exchange.id}`, { signal: controller.signal });
        if (!live() || document.hidden || mutating || contactVersion !== version || controller.signal.aborted) return;
        if (latest.state !== exchange.state || latest.listing_revision !== exchange.listing_revision || latest.updated_at !== exchange.updated_at
          || JSON.stringify(latest.permissions) !== JSON.stringify(exchange.permissions)) {
          hideContacts('The exchange changed. Reloading the current details…');
          refresh();
        } else if (exchange.state === 'accepted') loadContacts();
        // An unchanged pending exchange keeps its unsaved acceptance form.
      } catch (error) {
        if (error.name !== 'AbortError' && live() && contactVersion === version && exchange.state === 'accepted') hideContacts(errorMessage(error));
      }
    }
    activeDetail = { element: container, state: exchange.state, hideContacts, activate: loadContacts, revalidate };

    async function mutate(action, data, form, summary, submit, idle) {
      if (mutating || !live()) return;
      mutating = true;
      hideContacts('Contact details are hidden while the exchange is updated.');
      for (const itemForm of actionForms) for (const control of itemForm.querySelectorAll('input, select, textarea, button')) control.disabled = true;
      form.setAttribute('aria-busy', 'true');
      submit.textContent = 'Saving decision…';
      let replaced = false;
      try {
        const result = await request(`/api/exchanges/${exchange.id}/${action}`, { method: 'POST', data });
        for (const itemForm of actionForms) clearContactInputs(itemForm);
        if (!live()) return;
        hideContacts('The exchange changed. Contact details cleared.');
        replaced = true;
        const messages = { accepted: 'Application accepted. The whole listing is reserved; competing applications were declined.',
          declined: 'Application declined.', cancelled: 'Exchange cancelled. Any accepted reservation was released.',
          completed: 'Transfer recorded as complete. The listing is closed and contact details have been cleared.' };
        goWithMessage(`/exchanges/${exchange.id}`, messages[result.state] || 'Your decision has been saved.');
      } catch (error) {
        if (!live()) return;
        if (needsRecheck(error)) {
          for (const itemForm of actionForms) clearContactInputs(itemForm);
          replaced = true;
          goWithMessage(`/exchanges/${exchange.id}`, error.status === 409
            ? `${error.message} The current exchange is being reloaded. Review it before making another decision.`
            : 'The decision outcome could not be confirmed. The current exchange is being reloaded; no action will be repeated automatically.', true);
        } else showErrors(form, summary, errorMessage(error), error.fields);
      } finally {
        mutating = false;
        if (!replaced && live()) {
          for (const itemForm of actionForms) for (const control of itemForm.querySelectorAll('input, select, textarea, button')) control.disabled = false;
          form.setAttribute('aria-busy', 'false');
          submit.textContent = idle;
        }
      }
    }
    if (permissions.can_accept) {
      const form = el('form', { class: 'exchange-decision form-panel', novalidate: true });
      const summary = formErrorBox();
      const contact = contactFields(session.user);
      const submit = button('Accept & reserve listing', 'button primary', 'submit');
      form.append(el('h2', {}, 'Accept this application'), el('p', { class: 'exchange-small' }, `Reserve the entire ${formatQuantity(item.quantity)} yd³ for this applicant. Other pending applications will be declined.`), summary,
        el('div', { class: 'form-grid' }, contact.email.wrap, contact.consent.wrap), submit);
      form.addEventListener('submit', event => {
        event.preventDefault();
        if (mutating || !live()) return;
        const errors = contactErrors(contact, validEmail);
        if (Object.keys(errors).length) return showErrors(form, summary, 'Please check your exchange contact choice.', errors);
        clearErrors(form, summary);
        mutate('accept', { expected_revision: exchange.listing_revision, contact_email: contact.email.control.value.trim(), contact_consent: true }, form, summary, submit, 'Accept & reserve listing');
      });
      actionForms.push(form);
      right.append(form);
    }
    function decision(action, title, description, confirmationLabel, submitLabel) {
      const form = el('form', { novalidate: true });
      const summary = formErrorBox();
      const confirmation = checkbox(action === 'complete' ? 'transfer_confirmed' : 'decision_confirmed', confirmationLabel, false);
      const submit = button(submitLabel, `button ${action === 'complete' ? 'primary' : 'danger'}`, 'submit');
      form.append(el('p', { class: 'exchange-small' }, description), summary, confirmation.wrap, submit);
      form.addEventListener('submit', event => {
        event.preventDefault();
        if (mutating || !live()) return;
        if (!confirmation.control.checked) return showErrors(form, summary, 'Please confirm this decision first.', { [confirmation.control.name]: 'Tick this confirmation to continue.' });
        clearErrors(form, summary);
        mutate(action, action === 'complete' ? { transfer_confirmed: true } : {}, form, summary, submit, submitLabel);
      });
      actionForms.push(form);
      return el('details', { class: 'exchange-action' }, el('summary', {}, title), form);
    }
    if (permissions.can_complete) right.append(decision('complete', 'Record the completed transfer',
      'Only the listing owner can record completion, including when they own a material request. This closes the listing and clears both contact snapshots.',
      `I confirm the full ${formatQuantity(item.quantity)} yd³ transfer has finished.`, 'Mark exchange complete'));
    if (permissions.can_decline) right.append(decision('decline', 'Decline this application',
      'This ends this application and clears its chosen contact email. The listing stays open for other applicants.',
      'I want to decline this application.', 'Decline application'));
    if (permissions.can_cancel) right.append(decision('cancel', exchange.state === 'accepted' ? 'Cancel the accepted exchange' : 'Cancel your application',
      exchange.state === 'accepted' ? 'Cancellation reopens the target listing and clears contact snapshots. This exchange stays cancelled; previously declined applications do not reopen.' : 'This ends your pending application. The listing remains available for other applications.',
      'I want to cancel this exchange application.', 'Confirm cancellation'));
    if (terminal.has(exchange.state)) right.append(el('div', { class: 'terminal-note' }, el('h2', {}, 'Saved in your history.'),
      el('p', {}, 'This is a final state. The listing terms and status history remain available without contact details.')));
    right.append(el('div', { class: 'actions' }, link('Back to my exchanges', '#/exchanges', 'button secondary'),
      owner ? link('View my listing', `#/listings/${exchange.listing_id}`, 'button ghost') : link('Browse more material', '#/browse', 'button ghost')));
    container.append(el('div', { class: 'exchange-layout exchange-detail-layout' }, left, right));
    const history = el('section', { class: 'exchange-history' }, el('h2', {}, 'Exchange history'));
    const events = el('ol', { class: 'exchange-timeline' });
    for (const event of exchange.events || []) {
      const actor = event.actor_id === session.user.id ? 'You' : event.actor_id === exchange.owner_id ? exchange.owner_display_name : event.actor_id === exchange.applicant_id ? exchange.applicant_display_name : 'System';
      events.append(el('li', {}, el('strong', {}, prettyStatus(event.to_state)), el('span', {}, `${actor} · ${formattedDate(event.created_at)}`),
        event.reason ? el('p', {}, String(event.reason).replaceAll('_', ' ')) : null));
    }
    history.append(events.childElementCount ? events : el('p', {}, 'No history entries were returned. Refresh the exchange to check again.'));
    container.append(history);
    return container;
  }

  return { applicationView, listView, detailView, clearPrivateView,
    hideContacts: () => { if (activeDetail?.state === 'accepted') activeDetail.hideContacts(); },
    hasActiveDetail: () => Boolean(activeDetail),
    revalidateView: () => activeDetail?.revalidate(),
    activateView: () => activeDetail?.activate() };
}
