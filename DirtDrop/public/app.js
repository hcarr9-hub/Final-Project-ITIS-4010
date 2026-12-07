import { ApiError, getSession, setSession, request } from './api.js';
import { createExchangeUI } from './exchanges-ui.js';
import { createMapPlaceholder } from './map-loader.js';
import { el, link, button, heading, field, checkbox, formErrorBox, clearErrors, showErrors, errorMessage,
  lengthError, materialClass, formatQuantity, prettyStatus } from './ui.js';

const main = document.querySelector('#main');
const navigation = document.querySelector('#primary-navigation');
const menuToggle = document.querySelector('#menu-toggle');
const notice = document.querySelector('#app-notice');
const materials = ['Dirt', 'Gravel', 'Topsoil', 'Sand', 'Clean fill'];
const browseFields = ['q', 'kind', 'material', 'transport', 'area_id', 'origin_area_id', 'radius_miles', 'min_quantity', 'max_quantity', 'limit', 'offset'];
let areas = [];
let routeController;
let flash = null;
let loginPrefill = '';
let lastBrowse = '/browse';
let lastSessionCheck = 0;
let checkingSession = false;
let sessionCheckPromise = null;
let authTransitionPending = false;
let activeDialog = null;
let started = false;
const exchangeUI = createExchangeUI({ navigate, refresh: () => renderRoute(),
  setFlash: (message, error = false) => { flash = { message, error }; },
  pagination, rangeText, paramsFor, setFormBusy, validEmail, formattedDate });

function currentRoute() {
  const raw = location.hash.slice(1) || '/';
  if (!raw.startsWith('/') || raw.startsWith('//')) return { path: '/not-found', params: new URLSearchParams() };
  const url = new URL(raw, location.origin);
  return { path: url.pathname, params: url.searchParams };
}
function navigate(path, { replace = false } = {}) {
  if (replace) {
    history.replaceState(null, '', `#${path}`);
    renderRoute();
  } else if (location.hash === `#${path}`) renderRoute();
  else location.hash = path;
}
function safeReturn(value) {
  if (!value || !/^\/(?:post\/(?:offer|request)|dashboard|profile|exchanges(?:\/[1-9]\d*)?|listings\/[1-9]\d*(?:\/(?:edit|apply))?|browse)(?:\?[^#]*)?$/.test(value)) return '/dashboard';
  return value;
}
function authenticated(path) {
  if (getSession().user) return true;
  flash = { message: 'Sign in to continue. Your action will not be submitted automatically.' };
  navigate(`/login?next=${encodeURIComponent(path)}`, { replace: true });
  return false;
}
function updateNavigation(path) {
  const user = getSession().user;
  const links = [['Home', '/'], ['Browse', '/browse']];
  if (user) links.push(['My listings', '/dashboard'], ['Exchanges', '/exchanges']);
  navigation.replaceChildren(...links.map(([label, href]) => {
    const a = link(label, `#${href}`, 'nav-link');
    if (path === href || (href === '/browse' && /^\/listings\//.test(path)) || (href === '/exchanges' && /^\/exchanges\//.test(path))) a.setAttribute('aria-current', 'page');
    return a;
  }));
  navigation.append(link('Offer material +', '#/post/offer', 'button primary small'));
  const account = el('div', { class: 'nav-account' });
  if (user) {
    const profile = link('Profile', '#/profile', 'nav-link');
    if (path === '/profile') profile.setAttribute('aria-current', 'page');
    const logout = button('Sign out', 'text-button');
    logout.addEventListener('click', async () => {
      if (authTransitionPending) return showNotice('Your account change is still finishing. Please wait a moment.');
      const logoutSession = getSession();
      authTransitionPending = true;
      exchangeUI.hideContacts();
      logout.disabled = true;
      try {
        await request('/api/auth/logout', { method: 'POST', data: {} });
        // Profile refreshes may replace the object without changing its authentication.
        const current = getSession();
        if (current.user?.id !== logoutSession.user?.id || current.csrf_token !== logoutSession.csrf_token) return;
        setSession(null);
        flash = { message: 'You have signed out.' };
        navigate('/', { replace: true });
      } catch (error) {
        if (error.status !== 401) showNotice(errorMessage(error), true);
      } finally { authTransitionPending = false; logout.disabled = false; }
    });
    account.append(profile, logout);
  } else {
    const signIn = link('Sign in', '#/login', 'nav-link');
    if (path === '/login' || path === '/register') signIn.setAttribute('aria-current', 'page');
    account.append(signIn);
  }
  navigation.append(account);
  navigation.classList.remove('is-open');
  menuToggle.setAttribute('aria-expanded', 'false');
}
function showNotice(message, isError = false) {
  notice.textContent = message;
  notice.hidden = false;
  notice.classList.toggle('error-notice', isError);
}
function loading() {
  return el('div', { class: 'loading-panel', role: 'status' }, el('span', { class: 'loading-icon', 'aria-hidden': 'true' }), 'Loading…');
}
function pageError(error) {
  const title = error.status === 404 ? 'These details are unavailable.' : error.status === 403 ? 'You do not have access to this action.' : 'Something needs another try.';
  const box = el('section', { class: 'page-error' }, el('p', { class: 'eyebrow' }, 'LET’S GET YOU BACK'), el('h1', { tabindex: '-1' }, title), el('p', {}, errorMessage(error)));
  const actions = el('div', { class: 'actions' }, link('Browse materials', '#/browse', 'button primary'));
  if (error.status !== 404 && error.status !== 403) {
    const retry = button('Try again');
    retry.addEventListener('click', () => renderRoute());
    actions.append(retry);
  }
  box.append(actions);
  return box;
}
function emptyState(title, text, action = link('Offer material', '#/post/offer', 'button primary')) {
  return el('div', { class: 'empty-state' }, el('span', { class: 'empty-symbol', 'aria-hidden': 'true' }, '↗'), el('h2', {}, title), el('p', {}, text), action);
}
function picture(item, detail = false) {
  const visual = el('div', { class: `material-picture ${materialClass(item.material)}${detail ? ' detail-visual' : ''}`, 'aria-hidden': 'true' }, el('span', { class: 'material-code' }, item.material.toUpperCase()));
  return visual;
}
function card(item, own = false) {
  const visual = picture(item);
  const tags = el('div', { class: 'listing-tags' },
    el('span', { class: `tag${item.kind === 'request' ? ' request' : ''}` }, item.kind === 'offer' ? 'Available' : 'Wanted'));
  if (own && item.status !== 'open') tags.append(el('span', { class: 'tag state' }, prettyStatus(item.status)));
  if (item.is_demo) tags.append(el('span', { class: 'tag demo' }, 'Demo post'));
  visual.removeAttribute('aria-hidden');
  visual.append(tags);
  const area = item.area?.label || item.area_id;
  const body = el('div', { class: 'card-body' },
    el('h3', {}, link(item.title, `#/listings/${item.id}`, 'card-title')),
    el('p', { class: 'card-subtitle' }, `${formatQuantity(item.quantity)} yd³ · ${item.material}`),
    el('p', { class: 'card-location' }, `↳ ${area}`),
    el('p', { class: 'card-description' }, item.description || (item.kind === 'offer' ? 'Surplus material looking for its next project.' : 'Material wanted for an upcoming project.')),
    el('div', { class: 'card-bottom' }, el('span', { class: 'transport-text' }, item.transport === 'Either' ? 'Pickup or delivery' : item.transport), link(own && item.status === 'open' ? 'Manage listing →' : 'View details →', `#/listings/${item.id}`)));
  if (Number.isFinite(item.distance_miles)) body.insertBefore(el('p', { class: 'card-distance' }, `≈ ${item.distance_miles.toFixed(1)} miles · straight-line`), body.lastElementChild);
  if (Array.isArray(item.match_reasons)) {
    body.insertBefore(el('ul', { class: 'match-reasons' }, item.match_reasons.map(reason => el('li', {}, reason))), body.lastElementChild);
    body.insertBefore(el('p', { class: 'match-quantity' }, item.kind === 'offer'
      ? `Applying means receiving all ${formatQuantity(item.quantity)} yd³.`
      : `Applying means providing all ${formatQuantity(item.quantity)} yd³.`), body.lastElementChild);
  }
  return el('article', { class: 'listing-card', 'data-listing-id': item.id }, visual, body);
}
function listingGrid(items, own = false) {
  return el('div', { class: 'listing-grid' }, items.map(item => card(item, own)));
}
function categoryStrip(current = '') {
  return el('nav', { class: 'category-strip', 'aria-label': 'Material categories' },
    ['', ...materials].map(material => link(material || 'All materials', `#/browse${material ? `?material=${encodeURIComponent(material)}` : ''}`, `category-link${current === material ? ' active' : ''}`)));
}
function rangeText(result) {
  if (!result.total) return 'No matching posts';
  if (!result.items.length || result.offset >= result.total) return `No posts on this page · ${result.total} matching ${result.total === 1 ? 'post' : 'posts'}`;
  return `${result.offset + 1}–${Math.min(result.offset + result.items.length, result.total)} of ${result.total} ${result.total === 1 ? 'post' : 'posts'}`;
}
function pagination(result, params, path) {
  const stalePage = result.offset > 0 && (!result.items.length || result.offset >= result.total);
  if (!stalePage && (!result.total || result.total <= result.limit)) return document.createDocumentFragment();
  const bar = el('nav', { class: 'pagination', 'aria-label': 'Results pages' });
  function pageLink(label, offset) {
    const next = new URLSearchParams(params);
    next.set('offset', String(offset));
    next.set('limit', String(result.limit));
    return link(label, `#${path}?${next}`, 'button secondary small');
  }
  if (stalePage) {
    bar.append(el('span', {}, 'This page is now empty.'), pageLink('Back to first page', 0));
    return bar;
  }
  if (result.offset > 0) bar.append(pageLink('← Previous', Math.max(0, result.offset - result.limit)));
  bar.append(el('span', {}, `Page ${Math.floor(result.offset / result.limit) + 1} of ${Math.ceil(result.total / result.limit)}`));
  if (result.offset + result.items.length < result.total) bar.append(pageLink('Next →', result.offset + result.limit));
  return bar;
}
function paramsFor(params, allowed) {
  const filtered = new URLSearchParams();
  for (const key of allowed) if (params.get(key)) filtered.set(key, params.get(key));
  return filtered;
}

async function homeView(signal) {
  document.title = 'DirtDrop · Good material, another purpose.';
  const hero = el('section', { class: 'hero', 'aria-labelledby': 'hero-title' },
    el('div', { class: 'hero-copy' }, el('p', { class: 'eyebrow' }, 'A SECOND LIFE FOR SURPLUS'),
      el('h1', { id: 'hero-title', tabindex: '-1' }, 'Good dirt.', el('br'), el('em', {}, 'Fresh possibilities.')),
      el('p', { class: 'hero-description' }, 'Find dirt, gravel and landscaping materials for your next project. Or give your surplus a new place to call home.'),
      el('div', { class: 'hero-actions' }, link('Find material ↗', '#/browse', 'button primary'), link('Offer material +', '#/post/offer', 'button secondary')),
      el('p', { class: 'hero-request' }, 'Looking for something specific? ', link('Request material', '#/post/request'))),
    el('div', { class: 'hero-art', 'aria-hidden': 'true' }, el('img', { src: '/terrain.svg', alt: '', width: 720, height: 600 }),
      el('span', { class: 'hero-art-label' }, 'KEEP GOOD MATERIAL IN USE'),
      el('div', { class: 'hero-art-stamp' }, el('span', {}, 'MADE FOR REUSE'), el('strong', {}, 'Less leftover.'), el('strong', {}, 'More possibility.'))));
  const benefits = el('div', { class: 'principles' },
    [['01', 'Free material', 'Give surplus another purpose.'], ['02', 'Local discovery', 'Browse a supported demo area.'], ['03', 'One shared space', 'Offer what you have. Find what you need.']].map(([number, title, text]) =>
      el('div', { class: 'principle' }, el('span', { class: 'principle-number', 'aria-hidden': 'true' }, number), el('div', {}, el('h3', {}, title), el('p', {}, text)))));
  const section = el('section', { 'aria-labelledby': 'recent-title' },
    el('div', { class: 'section-heading' }, el('div', {}, el('p', { class: 'eyebrow' }, 'THE MATERIAL BOARD'), el('h2', { id: 'recent-title' }, 'A new project starts here.')), link('View all posts →', '#/browse', 'view-all')), categoryStrip());
  try {
    const result = await request('/api/listings?limit=6', { signal });
    section.append(result.items.length ? listingGrid(result.items) : emptyState('The board is ready for its first post.', 'Have extra material, or a project that needs some? Create an account and start the conversation with a listing.'));
  } catch (error) {
    if (error.name === 'AbortError') throw error;
    const retry = button('Reload listings', 'button secondary');
    retry.addEventListener('click', () => renderRoute());
    section.append(emptyState('Listings could not be loaded.', errorMessage(error), retry));
  }
  const banner = el('aside', { class: 'local-banner' }, el('div', {}, el('p', { class: 'eyebrow' }, 'HAVE A PROJECT IN MIND?'), el('h2', {}, 'Tell the board what you need.'), el('p', {}, 'Post a material request with your quantity and preferred pickup or delivery arrangement.')), link('Post a request →', '#/post/request', 'button secondary'));
  return el('div', {}, hero, benefits, section, banner);
}

async function browseView(params, signal) {
  document.title = 'Browse materials · DirtDrop';
  const query = paramsFor(params, browseFields);
  lastBrowse = `/browse${query.size ? `?${query}` : ''}`;
  const container = el('div', {}, heading('THE MATERIAL BOARD', 'Find your next project’s start.', 'Browse offers and wanted materials across our fictional demo areas.', el('div', { class: 'page-actions' }, link('Post a request', '#/post/request', 'button secondary'))));
  const form = el('form', { class: 'filter-panel', novalidate: true, 'aria-label': 'Filter listings' });
  const summary = formErrorBox();
  const grid = el('div', { class: 'filters-grid' });
  const search = field({ name: 'q', label: 'Search listings', type: 'search', value: query.get('q') || '', placeholder: 'Title, description or area', maxlength: 200 });
  search.wrap.classList.add('search-field');
  const specs = [
    { name: 'kind', label: 'Post type', options: [['', 'Offers & requests'], ['offer', 'Material offers'], ['request', 'Wanted materials']] },
    { name: 'material', label: 'Material', options: [['', 'All materials'], ...materials] },
    { name: 'area_id', label: 'Listing area (optional)', options: [['', 'All demo areas'], ...areas.map(area => [area.id, area.label])] },
    { name: 'transport', label: 'Transportation', options: [['', 'Any transport'], ['Pickup', 'Pickup available'], ['Delivery', 'Delivery available']] },
    { name: 'min_quantity', label: 'Minimum quantity (yd³)', type: 'number', min: 0.01, max: 100000, step: 'any', placeholder: 'No minimum' },
    { name: 'max_quantity', label: 'Maximum quantity (yd³)', type: 'number', min: 0.01, max: 100000, step: 'any', placeholder: 'No maximum' },
    { name: 'origin_area_id', label: 'Distance from demo area', options: [['', 'No distance sorting'], ...areas.map(area => [area.id, area.label])], hint: 'Uses a fictional area centroid.' },
    { name: 'radius_miles', label: 'Within radius (miles)', type: 'number', min: 0, max: 250, step: 'any', placeholder: 'No radius limit', hint: 'Approximate straight-line miles, up to 250.' }
  ];
  grid.append(search.wrap, ...specs.map(spec => field({ ...spec, value: query.get(spec.name) || '' }).wrap));
  form.append(summary, grid, el('div', { class: 'filter-actions' }, el('p', { class: 'filter-hint' }, 'Quantities are estimated yd³. Distances are approximate straight-line miles, not driving distances.'), el('div', { class: 'actions' }, link('Clear filters', '#/browse', 'button ghost'), button('Apply filters', 'button primary', 'submit'))));
  form.addEventListener('submit', event => {
    event.preventDefault();
    clearErrors(form, summary);
    const values = Object.fromEntries(new FormData(form));
    const errors = {};
    if (Array.from(values.q.trim()).length > 100) errors.q = 'Search must be at most 100 characters.';
    for (const key of ['min_quantity', 'max_quantity']) {
      if (values[key] !== '' && (!Number.isFinite(Number(values[key])) || Number(values[key]) < .01 || Number(values[key]) > 100000)) errors[key] = 'Enter a number from 0.01 to 100,000.';
    }
    if (values.min_quantity !== '' && values.max_quantity !== '' && Number(values.min_quantity) > Number(values.max_quantity)) errors.max_quantity = 'Maximum quantity must be at least the minimum.';
    if (values.radius_miles !== '') {
      if (!Number.isFinite(Number(values.radius_miles)) || Number(values.radius_miles) <= 0 || Number(values.radius_miles) > 250) errors.radius_miles = 'Enter a positive radius of at most 250 miles.';
      if (!values.origin_area_id) errors.origin_area_id = 'Choose a demo area to use a radius.';
    }
    if (Object.keys(errors).length) return showErrors(form, summary, 'Please check your filters.', errors);
    const next = new URLSearchParams();
    for (const [key, value] of Object.entries(values)) if (value.trim()) next.set(key, value.trim());
    navigate(`/browse${next.size ? `?${next}` : ''}`);
  });
  container.append(form);
  const result = await request(`/api/listings?${query}`, { signal });
  container.append(el('div', { class: 'results-heading' }, el('h2', {}, 'Open listings'), el('p', { class: 'results-count', role: 'status' }, rangeText(result))));
  container.append(createMapPlaceholder(result, signal));
  if (result.items.length) container.append(listingGrid(result.items));
  else if (result.total > 0) container.append(emptyState('This page is now empty.', 'Matching posts are on earlier pages. Use the first-page link below to see them.', document.createDocumentFragment()));
  else container.append(emptyState('No materials match these filters.', 'Try another area or material, clear the filters, or post what you need.', el('div', { class: 'actions' }, link('Clear filters', '#/browse', 'button secondary'), link('Request material', '#/post/request', 'button primary'))));
  container.append(pagination(result, query, '/browse'));
  return container;
}

async function dashboardView(params, signal) {
  document.title = 'My listings · DirtDrop';
  const user = getSession().user;
  const query = paramsFor(params, ['kind', 'status', 'limit', 'offset']);
  const [result, summary] = await Promise.all([request(`/api/me/listings?${query}`, { signal }), request('/api/me/summary', { signal })]);
  const container = el('div', {}, heading('YOUR MATERIAL BOARD', `Welcome, ${user.display_name}.`, 'A little less leftover. Keep track of the materials you offer and the ones you need.', el('div', { class: 'page-actions' }, link('Request material', '#/post/request', 'button secondary'), link('Offer material +', '#/post/offer', 'button primary'))));
  const stats = [['Active offers', summary.active_offers, 'Your open or reserved offers'], ['Active requests', summary.active_requests, 'Your open or reserved requests'], ['Awaiting your decision', summary.awaiting_decision, 'Received pending applications']];
  container.append(el('section', { class: 'dashboard-stats', 'aria-label': 'Your listing summary' }, stats.map(([label, count, note]) => el('div', { class: 'stat-card' }, el('span', { class: 'stat-label' }, label), el('strong', { class: 'stat-number' }, count), el('span', { class: 'stat-note' }, note)))));
  container.append(el('nav', { class: 'dashboard-exchanges', 'aria-label': 'Your exchange activity' },
    link('Review received applications →', '#/exchanges?direction=received&state=pending', 'button primary'),
    link('Sent applications', '#/exchanges?direction=sent', 'button secondary'),
    link('Accepted exchanges', '#/exchanges?state=accepted', 'button secondary')));
  const form = el('form', { class: 'dashboard-filter', 'aria-label': 'Filter your listings' });
  form.append(field({ name: 'kind', label: 'Post type', value: query.get('kind') || '', options: [['', 'Offers & requests'], ['offer', 'Offers'], ['request', 'Requests']] }).wrap,
    field({ name: 'status', label: 'Listing status', value: query.get('status') || '', options: [['', 'All statuses'], ['open', 'Open'], ['reserved', 'Reserved'], ['closed', 'Closed'], ['withdrawn', 'Withdrawn']] }).wrap,
    button('Update view', 'button secondary', 'submit'));
  form.addEventListener('submit', event => {
    event.preventDefault();
    const next = new URLSearchParams();
    for (const [key, value] of new FormData(form)) if (value) next.set(key, value);
    navigate(`/dashboard${next.size ? `?${next}` : ''}`);
  });
  container.append(form, el('div', { class: 'results-heading' }, el('h2', {}, 'Your listings'), el('p', { class: 'results-count', role: 'status' }, rangeText(result))));
  if (result.items.length) container.append(listingGrid(result.items, true));
  else if (result.total > 0) container.append(emptyState('This page is now empty.', 'Matching listings are on earlier pages. Use the first-page link below to see them.', document.createDocumentFragment()));
  else container.append(emptyState('Make room for your first listing.', 'Offer surplus material or tell the board what you need. If you have already posted, try a different status filter.', link('Create an offer', '#/post/offer', 'button primary')));
  container.append(pagination(result, query, '/dashboard'), el('p', { class: 'account-hint' }, 'Open a listing to see its suggested matches. You can edit or withdraw open listings; doing so declines pending applications. Reserved listings are managed through their accepted exchange.'));
  return container;
}

function formattedDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Recently' : new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' }).format(date);
}
async function detailView(id, params, signal) {
  const item = await request(`/api/listings/${id}`, { signal });
  document.title = `${item.title} · DirtDrop`;
  const owner = getSession().user?.id === item.owner_id;
  const breadcrumb = el('nav', { class: 'breadcrumb', 'aria-label': 'Breadcrumb' }, link('Browse materials', `#${lastBrowse}`), el('span', { 'aria-hidden': 'true' }, '/'), el('span', {}, item.material));
  const tags = el('div', { class: 'category-strip' }, el('span', { class: `tag${item.kind === 'request' ? ' request' : ''}` }, item.kind === 'offer' ? 'Material offer' : 'Wanted material'), el('span', { class: 'tag state' }, prettyStatus(item.status)));
  if (item.is_demo) tags.append(el('span', { class: 'tag' }, 'Fictional demo post'));
  const content = el('div', { class: 'detail-main' }, picture(item, true), tags,
    el('h1', { tabindex: '-1' }, item.title), el('p', { class: 'detail-metadata' }, `Posted by ${item.owner_display_name} · ${formattedDate(item.created_at)}`),
    el('section', { class: 'detail-section' }, el('h2', {}, 'About this material'), el('p', {}, item.description || 'No extra description has been provided.')));
  if (item.kind === 'offer') content.append(el('section', { class: 'detail-section' }, el('h2', {}, 'Material condition'), el('p', {}, item.condition_notes), el('p', { class: 'inline-note' }, 'The provider has declared no known or suspected contamination. This is self-reported; DirtDrop does not inspect or certify suitability.')));
  content.append(el('section', { class: 'detail-section' }, el('h2', {}, 'Location & transportation'), el('p', {}, `Area: ${item.area?.label || item.area_id}. These are fictional, approximate demo areas, not pickup or delivery addresses.`), el('p', {}, item.transport === 'Pickup' ? 'Pickup: the recipient collects the material.' : item.transport === 'Delivery' ? 'Delivery: the provider brings the material.' : 'Either pickup or delivery can be considered.')));
  const facts = el('dl', { class: 'detail-facts' }, [['Material', item.material], ['Approximate area', item.area?.label || item.area_id], ['Transportation', item.transport === 'Either' ? 'Pickup or delivery' : item.transport], ['Status', prettyStatus(item.status)]].map(([label, value]) => el('div', {}, el('dt', {}, label), el('dd', {}, value))));
  const aside = el('aside', { class: 'detail-aside' }, el('span', { class: 'price-label' }, item.kind === 'offer' ? 'FREE MATERIAL · ESTIMATED AMOUNT' : 'WANTED MATERIAL · ESTIMATED AMOUNT'), el('p', { class: 'detail-quantity' }, formatQuantity(item.quantity), el('small', {}, 'yd³')), el('p', { class: 'detail-quantity-note' }, item.kind === 'offer' ? 'One complete material lot' : 'Total amount requested'), facts);
  if (owner && item.status === 'open') {
    const withdraw = button('Withdraw listing', 'button danger');
    withdraw.addEventListener('click', () => confirmWithdrawal(item, withdraw));
    aside.append(el('div', { class: 'actions' }, link('Edit listing', `#/listings/${item.id}/edit`, 'button primary'), withdraw));
  } else if (owner) aside.append(el('div', { class: 'actions' }, link(item.status === 'reserved' ? 'View accepted exchanges' : 'View exchange history', `#/exchanges?direction=received${item.status === 'reserved' ? '&state=accepted' : ''}`, 'button primary'), link('Back to my listings', '#/dashboard', 'button secondary')));
  else if (item.status === 'open') aside.append(el('div', { class: 'actions' },
    link(getSession().user ? (item.kind === 'offer' ? 'Apply to receive this material' : 'Apply to provide this material') : 'Sign in to apply',
      getSession().user ? `#/listings/${item.id}/apply` : `#/login?next=${encodeURIComponent(`/listings/${item.id}/apply`)}`, 'button primary')),
    el('p', { class: 'detail-status' }, `An application covers the entire ${formatQuantity(item.quantity)} yd³. It does not reserve this listing until the owner accepts.`));
  if (getSession().user) aside.append(link(owner ? 'Review received applications →' : 'Check my exchanges →', owner ? '#/exchanges?direction=received' : '#/exchanges?direction=sent', 'detail-exchange-link'));
  aside.append(el('p', { class: 'detail-footnote' }, 'Material is free; any transportation costs are arranged separately. Never place private contact details in public listing text.'));
  const container = el('div', {}, breadcrumb, el('div', { class: 'detail-layout' }, content, aside));
  if (owner && item.status === 'open') container.append(await matchesView(item, params, signal));
  return container;
}

async function matchesView(item, params, signal) {
  const query = paramsFor(params, ['radius_miles', 'limit', 'offset']);
  const section = el('section', { class: 'matches-section', 'aria-labelledby': 'matches-heading' },
    el('div', { class: 'section-heading' }, el('div', {}, el('p', { class: 'eyebrow' }, 'SUGGESTED, NEVER RESERVED'), el('h2', { id: 'matches-heading' }, 'A possible next connection.'))),
    el('p', { class: 'page-subtitle' }, `Open ${item.kind === 'offer' ? 'requests' : 'offers'} for ${item.material.toLowerCase()}, from other people, with compatible quantities and transportation. Sorted by approximate straight-line distance from this listing’s demo area.`),
    el('p', { class: 'inline-note' }, 'Applying to a suggested post exchanges that target’s whole quantity. This source listing remains unchanged and may need to be withdrawn separately.'));
  const form = el('form', { class: 'dashboard-filter', novalidate: true, 'aria-label': 'Filter suggested matches' });
  const summary = formErrorBox();
  const radius = field({ name: 'radius_miles', label: 'Maximum distance (miles)', type: 'number', value: query.get('radius_miles') || '', min: 0, max: 250, step: 'any', placeholder: 'No radius limit', hint: 'Approximate straight-line miles from this listing’s area.' });
  form.append(radius.wrap, button('Update matches', 'button secondary', 'submit'));
  form.addEventListener('submit', event => {
    event.preventDefault();
    clearErrors(form, summary);
    const value = radius.control.value;
    if (value !== '' && (!Number.isFinite(Number(value)) || Number(value) <= 0 || Number(value) > 250)) return showErrors(form, summary, 'Please check the match radius.', { radius_miles: 'Enter a positive radius of at most 250 miles.' });
    const next = new URLSearchParams(query);
    next.delete('offset');
    if (value) next.set('radius_miles', value); else next.delete('radius_miles');
    navigate(`/listings/${item.id}${next.size ? `?${next}` : ''}`);
  });
  section.append(summary, form);
  try {
    const result = await request(`/api/listings/${item.id}/matches?${query}`, { signal });
    section.append(el('p', { class: 'results-count', role: 'status' }, rangeText(result)));
    if (result.items.length) section.append(listingGrid(result.items));
    else section.append(emptyState(result.total ? 'This match page is now empty.' : 'No compatible posts yet.', result.total ? 'Use the first-page link to see current suggestions.' : 'Try a wider radius, or check back after other people publish matching material.', link('Browse all material', '#/browse', 'button secondary')));
    section.append(pagination(result, query, `/listings/${item.id}`));
  } catch (error) {
    if (error.name === 'AbortError' || error.status === 401) throw error;
    const retry = button('Reload listing & matches', 'button secondary');
    retry.addEventListener('click', () => renderRoute());
    section.append(emptyState('Matches could not be loaded.', errorMessage(error), retry));
  }
  return section;
}

function setFormBusy(form, submit, busy, idle, pending) {
  form.dataset.busy = busy ? 'true' : 'false';
  form.setAttribute('aria-busy', String(busy));
  for (const control of form.querySelectorAll('input, select, textarea, button')) control.disabled = busy;
  submit.textContent = busy ? pending : idle;
}
function validateListingForm(data) {
  const errors = {};
  const titleError = lengthError(data.title, 3, 80, 'Title');
  if (titleError) errors.title = titleError;
  if (!materials.includes(data.material)) errors.material = 'Choose a material.';
  if (!Number.isFinite(data.quantity) || data.quantity < .01 || data.quantity > 100000) errors.quantity = 'Enter a quantity from 0.01 to 100,000 cubic yards.';
  if (!areas.some(area => area.id === data.area_id)) errors.area_id = 'Choose a supported demo area.';
  if (!['Pickup', 'Delivery', 'Either'].includes(data.transport)) errors.transport = 'Choose a transportation option.';
  if (Array.from(data.description.trim()).length > 500) errors.description = 'Description must contain at most 500 characters.';
  if (data.kind === 'offer') {
    const conditionError = lengthError(data.condition_notes, 3, 500, 'Material condition');
    if (conditionError) errors.condition_notes = conditionError;
    if (!data.material_declared) errors.material_declared = 'Confirm the material declaration before publishing.';
  }
  return errors;
}
async function listingFormView(kind, id, signal) {
  let item = null;
  if (id) {
    item = await request(`/api/listings/${id}`, { signal });
    if (item.owner_id !== getSession().user?.id) throw new ApiError('Only the owner can edit this listing.', 403);
    if (item.status !== 'open') throw new ApiError('Only open listings can be edited. Return to your dashboard to view its status.', 409);
    kind = item.kind;
  }
  const editing = Boolean(item);
  document.title = `${editing ? 'Edit listing' : kind === 'offer' ? 'Offer material' : 'Request material'} · DirtDrop`;
  const title = editing ? 'Give your listing an update.' : kind === 'offer' ? 'Give good material a new home.' : 'What does your project need?';
  const container = el('div', {}, heading(editing ? 'MANAGE YOUR LISTING' : 'ADD TO THE MATERIAL BOARD', title, editing ? 'Keep your quantity, description and collection details current.' : 'A clear description helps the right material find the right project.'));
  if (!editing) container.append(el('nav', { class: 'post-type-tabs', 'aria-label': 'Post type' }, link('Offer material', '#/post/offer', `button ${kind === 'offer' ? 'primary' : 'secondary'}`), link('Request material', '#/post/request', `button ${kind === 'request' ? 'primary' : 'secondary'}`)));
  const form = el('form', { class: 'form-panel', novalidate: true });
  const summary = formErrorBox();
  const grid = el('div', { class: 'form-grid' });
  const controls = {};
  function add(spec) {
    const result = field(spec);
    controls[spec.name] = result.control;
    grid.append(result.wrap);
    return result.control;
  }
  add({ name: 'title', label: 'Title', value: item?.title || '', placeholder: kind === 'offer' ? 'e.g. Extra gravel from a driveway project' : 'e.g. Topsoil needed for a new garden', maxlength: 160, required: true, full: true });
  add({ name: 'material', label: 'Material', value: item?.material || '', options: [['', 'Choose a material'], ...materials], required: true });
  add({ name: 'quantity', label: 'Quantity (cubic yards)', type: 'number', value: item?.quantity ?? '', min: .01, max: 100000, step: 'any', placeholder: 'e.g. 5', hint: 'An estimate between 0.01 and 100,000 yd³.', required: true });
  add({ name: 'area_id', label: 'Approximate area', value: item?.area_id || '', options: [['', 'Choose a demo area'], ...areas.map(area => [area.id, area.label])], hint: 'Fictional areas; no exact addresses.', required: true });
  add({ name: 'transport', label: 'Transportation', value: item?.transport || 'Either', options: [['Pickup', 'Pickup — recipient collects'], ['Delivery', 'Delivery — provider brings it'], ['Either', 'Either pickup or delivery']], required: true });
  add({ name: 'description', label: 'Description (optional)', type: 'textarea', value: item?.description || '', maxlength: 1000, full: true, placeholder: 'Useful details about the material or your project.', hint: 'Up to 500 characters. Do not include addresses, emails or phone numbers.' });
  if (kind === 'offer') {
    grid.append(el('div', { class: 'form-divider' }, el('h2', {}, 'Be clear about the material.'), el('p', {}, 'Describe the material honestly so others can assess its suitability.')));
    add({ name: 'condition_notes', label: 'Material condition', type: 'textarea', value: item?.condition_notes || '', maxlength: 1000, required: true, full: true, rows: 3, placeholder: 'e.g. Loose gravel left over from our driveway; mixed sizes.', hint: 'Required: 3–500 characters. DirtDrop does not independently inspect materials.' });
    const declaration = checkbox('material_declared', 'I confirm this material is not known or suspected to be hazardous or contaminated.', Boolean(item?.material_declared));
    controls.material_declared = declaration.control;
    grid.append(declaration.wrap);
    if (editing) {
      for (const control of [controls.material, controls.condition_notes]) control.addEventListener('input', () => { controls.material_declared.checked = false; });
    }
  }
  const idle = editing ? 'Save changes' : kind === 'offer' ? 'Publish offer' : 'Publish request';
  const submit = button(idle, 'button primary', 'submit');
  form.append(el('p', { class: 'form-intro' }, 'All fields are required unless marked optional.'), summary, grid);
  if (editing) form.append(el('p', { class: 'inline-note' }, 'Saving changed terms will decline pending applications. Applicants will need to apply again. Your listing type cannot be changed.'));
  form.append(el('div', { class: 'form-footer' }, link('Cancel', editing ? `#/listings/${item.id}` : '#/dashboard', 'button ghost'), submit));
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (form.dataset.busy === 'true') return;
    clearErrors(form, summary);
    const data = { kind, title: controls.title.value.trim(), material: controls.material.value, quantity: controls.quantity.value === '' ? NaN : Number(controls.quantity.value), area_id: controls.area_id.value, transport: controls.transport.value, description: controls.description.value.trim() };
    if (kind === 'offer') { data.condition_notes = controls.condition_notes.value.trim(); data.material_declared = controls.material_declared.checked; }
    const errors = validateListingForm(data);
    if (Object.keys(errors).length) return showErrors(form, summary, 'Please check the highlighted fields.', errors);
    if (editing) { delete data.kind; data.expected_revision = item.revision; }
    setFormBusy(form, submit, true, idle, editing ? 'Saving…' : 'Publishing…');
    try {
      const result = await request(editing ? `/api/listings/${item.id}` : '/api/listings', { method: editing ? 'PATCH' : 'POST', data });
      if (form.isConnected) {
        flash = { message: editing ? 'Your listing has been updated.' : 'Your listing is published and ready to browse.' };
        navigate(`/listings/${result.id}`);
      }
    } catch (error) {
      if (form.isConnected) {
        if (error.status === 409 || error.status === 0 || error.status >= 500 || error.code === 'BAD_RESPONSE') {
          flash = { message: `${error.message} ${editing ? 'Current listing details are being reloaded; review them before saving again.' : 'Your listings are being reloaded; check for a saved post before publishing again.'}`, error: true };
          navigate(editing ? `/listings/${item.id}` : '/dashboard', { replace: true });
        } else showErrors(form, summary, errorMessage(error), error.fields);
      }
    }
    finally { setFormBusy(form, submit, false, idle, ''); }
  });
  const advice = el('aside', { class: 'advice-panel' }, el('p', { class: 'eyebrow' }, 'A GOOD LISTING GOES FURTHER'), el('h2', {}, 'A little detail makes a difference.'),
    el('ul', {}, el('li', {}, 'Give the material a descriptive, specific title.'), el('li', {}, 'Estimate the total amount in cubic yards.'), el('li', {}, 'Describe condition and transportation clearly.'), el('li', {}, 'Keep personal details out of public fields.')),
    el('div', { class: 'advice-rule' }, el('p', {}, 'This is a local demo using fictional areas. Use sample information while trying it out.')));
  container.append(el('div', { class: 'form-layout' }, form, advice));
  return container;
}

function confirmWithdrawal(item, opener) {
  const dialog = el('dialog', { 'aria-labelledby': 'withdraw-title' });
  activeDialog?.close();
  activeDialog?.remove();
  activeDialog = dialog;
  const cancel = button('Keep listing', 'button secondary');
  const confirm = button('Withdraw listing', 'button danger');
  const message = el('p', { class: 'error-summary', role: 'alert', hidden: true });
  let pending = false;
  dialog.append(el('p', { class: 'eyebrow' }, 'REMOVE FROM PUBLIC BROWSE'), el('h2', { id: 'withdraw-title' }, 'Withdraw this listing?'), el('p', {}, `“${item.title}” will leave public results and remain in your listing history. Its pending applications will be declined and their contact snapshots cleared. This action cannot be undone.`), message, el('div', { class: 'dialog-actions' }, cancel, confirm));
  function close() { dialog.close(); dialog.remove(); if (activeDialog === dialog) activeDialog = null; if (opener.isConnected) opener.focus(); }
  cancel.addEventListener('click', close);
  dialog.addEventListener('cancel', event => { if (pending) event.preventDefault(); });
  dialog.addEventListener('close', () => { if (!pending && dialog.isConnected) { dialog.remove(); if (activeDialog === dialog) activeDialog = null; if (opener.isConnected) opener.focus(); } });
  confirm.addEventListener('click', async () => {
    if (pending) return;
    pending = true;
    cancel.disabled = confirm.disabled = true;
    confirm.textContent = 'Withdrawing…';
    message.hidden = true;
    try {
      await request(`/api/listings/${item.id}/withdraw`, { method: 'POST', data: { expected_revision: item.revision } });
      const stillVisible = dialog.isConnected;
      close();
      if (stillVisible) { flash = { message: 'Listing withdrawn. It remains in your history.' }; navigate('/dashboard'); }
    } catch (error) {
      if (dialog.isConnected) {
        if (error.status === 409 || error.status === 0 || error.status >= 500 || error.code === 'BAD_RESPONSE') {
          close();
          flash = { message: `${error.message} Current listing details are being reloaded; no withdrawal will be repeated automatically.`, error: true };
          navigate(`/listings/${item.id}`, { replace: true });
        } else { message.textContent = errorMessage(error); message.hidden = false; }
      }
    } finally { pending = false; cancel.disabled = confirm.disabled = false; confirm.textContent = 'Withdraw listing'; }
  });
  document.body.append(dialog);
  dialog.showModal();
  cancel.focus();
}

function validEmail(value) {
  return value.length <= 254 && /^[\x21-\x7e]+$/.test(value) && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}
function accountView(register, params) {
  document.title = `${register ? 'Create account' : 'Sign in'} · DirtDrop`;
  const next = safeReturn(params.get('next'));
  const title = register ? 'Make room for possibilities.' : 'Good to see you again.';
  const form = el('form', { novalidate: true });
  const summary = formErrorBox();
  const grid = el('div', { class: 'form-grid' });
  let name;
  if (register) {
    name = field({ name: 'display_name', label: 'Display name', required: true, maxlength: 120, autocomplete: 'nickname', placeholder: 'How you’ll appear on the board' });
    grid.append(name.wrap);
  }
  const email = field({ name: 'email', label: 'Email', type: 'email', required: true, maxlength: 254, autocomplete: 'username', value: register ? '' : loginPrefill, placeholder: 'you@example.test', spellcheck: 'false', autocapitalize: 'none' });
  loginPrefill = '';
  const password = field({ name: 'password', label: 'Password', type: 'password', required: true, autocomplete: register ? 'new-password' : 'current-password', maxlength: 256, hint: register ? 'Use 15–128 characters, up to 512 UTF-8 bytes. Spaces are welcome.' : 'Your password is case-sensitive.' });
  const passwordWrap = el('div', { class: 'password-wrap' });
  password.control.replaceWith(passwordWrap);
  const toggle = button('Show', 'password-toggle');
  toggle.setAttribute('aria-label', 'Show password');
  toggle.addEventListener('click', () => {
    const show = password.control.type === 'password';
    password.control.type = show ? 'text' : 'password';
    toggle.textContent = show ? 'Hide' : 'Show';
    toggle.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
  });
  passwordWrap.append(password.control, toggle);
  grid.append(email.wrap, password.wrap);
  const idle = register ? 'Create account' : 'Sign in';
  const submit = button(idle, 'button primary', 'submit');
  form.append(summary, grid, submit);
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (form.dataset.busy === 'true') return;
    clearErrors(form, summary);
    const data = { email: email.control.value.trim(), password: password.control.value };
    const errors = {};
    if (!validEmail(data.email)) errors.email = 'Enter a valid email address, up to 254 characters.';
    if (!data.password) errors.password = 'Enter your password.';
    if (register) {
      data.display_name = name.control.value.trim();
      const nameError = lengthError(data.display_name, 2, 60, 'Display name');
      if (nameError) errors.display_name = nameError;
      const length = Array.from(data.password).length;
      if (length < 15 || length > 128 || new TextEncoder().encode(data.password).length > 512) errors.password = 'Use 15–128 characters and no more than 512 UTF-8 bytes.';
    }
    if (Object.keys(errors).length) return showErrors(form, summary, 'Please check the highlighted fields.', errors);
    if (!register && authTransitionPending) return showErrors(form, summary, 'Your account change is still finishing. Please wait a moment, then sign in.');
    if (!register) authTransitionPending = true;
    setFormBusy(form, submit, true, idle, register ? 'Creating account…' : 'Signing in…');
    try {
      const result = await request(register ? '/api/auth/register' : '/api/auth/login', { method: 'POST', data, preAuth: true });
      password.control.value = '';
      if (register) {
        if (form.isConnected) { loginPrefill = data.email; flash = { message: 'Account created. Sign in to continue.' }; navigate(`/login?next=${encodeURIComponent(next)}`); }
      } else {
        setSession(result);
        lastSessionCheck = Date.now();
        if (form.isConnected) { flash = { message: 'You’re signed in. Welcome to DirtDrop.' }; navigate(next); }
        else updateNavigation(currentRoute().path);
      }
    } catch (error) { if (form.isConnected) showErrors(form, summary, errorMessage(error), error.fields); }
    finally { if (!register) authTransitionPending = false; setFormBusy(form, submit, false, idle, ''); }
  });
  const alternative = register ? el('p', { class: 'auth-alternate' }, 'Already have an account? ', link('Sign in', `#/login?next=${encodeURIComponent(next)}`)) : el('p', { class: 'auth-alternate' }, 'New to the material board? ', link('Create an account', `#/register?next=${encodeURIComponent(next)}`));
  return el('section', { class: 'auth-layout' },
    el('div', { class: 'auth-art', 'aria-hidden': 'true' }, el('div', { class: 'auth-art-copy' }, el('p', { class: 'eyebrow' }, 'FOR THE NEXT GOOD PROJECT'), el('h2', {}, 'One person’s surplus.', el('br'), 'Another’s starting point.'), el('p', {}, 'A place for dirt, gravel and a little more possibility.')), el('img', { src: '/terrain.svg', alt: '', width: 720, height: 600 })),
    el('div', { class: 'auth-main' }, el('p', { class: 'eyebrow' }, register ? 'JOIN THE MATERIAL BOARD' : 'WELCOME BACK'), el('h1', { tabindex: '-1' }, title), el('p', { class: 'page-subtitle' }, register ? 'One account to offer materials and request what you need.' : 'Sign in to publish and manage your material listings.'), form, alternative,
      el('p', { class: 'auth-caveat' }, 'Local academic demo: use a sample account and a password you do not use elsewhere. Email ownership is unverified; email delivery and account recovery are not available.')));
}

function profileView() {
  document.title = 'Your profile · DirtDrop';
  const user = getSession().user;
  const form = el('form', { class: 'form-panel', novalidate: true });
  const summary = formErrorBox();
  const name = field({ name: 'display_name', label: 'Display name', value: user.display_name, required: true, maxlength: 120, autocomplete: 'nickname', full: true, hint: 'Shown with your public listings. Use 2–60 characters.' });
  const preference = field({ name: 'contact_preference', label: 'Exchange contact-form preference', value: user.contact_preference, options: [['ask_each_time', 'Ask me for an email each time'], ['prefill_account_email', 'Prefill my account email']], full: true, hint: 'Applies to new application and acceptance forms. Prefilling never gives permission to share your email.' });
  const submit = button('Save profile', 'button primary', 'submit');
  form.append(el('div', { class: 'profile-email' }, el('strong', {}, user.email), el('span', {}, 'Account email · Private · Not verified. Email changes are not available in this preview.')), summary, el('div', { class: 'form-grid' }, name.wrap, preference.wrap), el('div', { class: 'form-footer' }, link('Back to my listings', '#/dashboard', 'button ghost'), submit));
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (form.dataset.busy === 'true') return;
    clearErrors(form, summary);
    const nameError = lengthError(name.control.value, 2, 60, 'Display name');
    if (nameError) return showErrors(form, summary, 'Please check your display name.', { display_name: nameError });
    setFormBusy(form, submit, true, 'Save profile', 'Saving…');
    try {
      const updated = await request('/api/me', { method: 'PATCH', data: { display_name: name.control.value.trim(), contact_preference: preference.control.value } });
      // A delayed profile response must not recreate UI identity after logout.
      if (getSession().user?.id === user.id && form.isConnected) {
        setSession({ ...getSession(), user: updated });
        showNotice('Your profile has been saved.');
        updateNavigation('/profile');
      }
    } catch (error) { if (form.isConnected) showErrors(form, summary, errorMessage(error), error.fields); }
    finally { setFormBusy(form, submit, false, 'Save profile', ''); }
  });
  return el('div', {}, heading('YOUR ACCOUNT', 'A name for the material board.', 'Update the profile attached to your offers and requests.'), el('div', { class: 'form-layout' }, form,
    el('aside', { class: 'advice-panel' }, el('p', { class: 'eyebrow' }, 'PRIVACY BY DEFAULT'), el('h2', {}, 'Your email stays private.'), el('p', {}, 'Public listings show your display name, material information and approximate demo area.'), el('p', {}, 'Each exchange requires an explicit, initially unchecked consent choice. This preference only prepares the contact form; it never changes existing exchange contacts.'))));
}

async function renderRoute() {
  if (!started) return;
  exchangeUI.clearPrivateView();
  routeController?.abort();
  routeController = new AbortController();
  const controller = routeController;
  const renderSession = getSession();
  const { path, params } = currentRoute();
  activeDialog?.close();
  activeDialog?.remove();
  activeDialog = null;
  updateNavigation(path);
  notice.hidden = true;
  if (flash) { showNotice(flash.message, flash.error); flash = null; }
  main.setAttribute('aria-busy', 'true');
  main.replaceChildren(loading());
  let view;
  const protectedRoute = path === '/dashboard' || path === '/profile' || /^\/exchanges(?:\/[1-9]\d*)?$/.test(path) || /^\/post\/(offer|request)$/.test(path) || /^\/listings\/[1-9]\d*\/(edit|apply)$/.test(path);
  if (protectedRoute && !authenticated(`${path}${params.size ? `?${params}` : ''}`)) return;
  try {
    if (path === '/') view = await homeView(controller.signal);
    else if (path === '/browse') view = await browseView(params, controller.signal);
    else if (path === '/dashboard') view = await dashboardView(params, controller.signal);
    else if (path === '/profile') view = profileView();
    else if (path === '/exchanges') view = await exchangeUI.listView(params, controller.signal);
    else if (/^\/exchanges\/[1-9]\d*$/.test(path)) view = await exchangeUI.detailView(path.split('/')[2], controller.signal);
    else if (/^\/listings\/[1-9]\d*\/apply$/.test(path)) view = await exchangeUI.applicationView(path.split('/')[2], controller.signal);
    else if (path === '/login' || path === '/register') {
      if (getSession().user) { navigate('/dashboard', { replace: true }); return; }
      view = accountView(path === '/register', params);
    } else if (/^\/post\/(offer|request)$/.test(path)) view = await listingFormView(path.split('/')[2], null, controller.signal);
    else if (/^\/listings\/[1-9]\d*\/edit$/.test(path)) view = await listingFormView(null, path.split('/')[2], controller.signal);
    else if (/^\/listings\/[1-9]\d*$/.test(path)) view = await detailView(path.split('/')[2], params, controller.signal);
    else throw new ApiError('This page is not part of the current preview. Choose a page from the navigation.', 404);
    if (controller !== routeController || controller.signal.aborted) return;
    main.replaceChildren(view);
    exchangeUI.activateView();
    main.setAttribute('aria-busy', 'false');
    main.querySelector('h1')?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  } catch (error) {
    if (error.name === 'AbortError' || controller !== routeController) return;
    if (error.status === 401 && getSession().user && getSession() !== renderSession) {
      // An obsolete response cannot expire a newer login. Reload with its identity.
      renderRoute();
      return;
    }
    if (error.status === 401 && !getSession().user) {
      // Only the transport layer expires the session that issued the request.
      flash = { message: 'Your session ended. Sign in again to continue.' };
      navigate(`/login?next=${encodeURIComponent(safeReturn(path))}`, { replace: true });
      return;
    }
    main.replaceChildren(pageError(error));
    main.setAttribute('aria-busy', 'false');
    main.querySelector('h1')?.focus({ preventScroll: true });
  }
}

async function recheckSession({ force = false } = {}) {
  if (!started || authTransitionPending) return false;
  if (checkingSession) return sessionCheckPromise;
  if (!force && Date.now() - lastSessionCheck < 10000) return true;
  checkingSession = true;
  const check = (async () => {
    try {
      const beforeSession = getSession();
      const value = await request('/api/session');
      // Login/logout may finish while this focus check is in flight.
      if (authTransitionPending || getSession() !== beforeSession) return false;
      setSession(value);
      lastSessionCheck = Date.now();
      if (beforeSession.user?.id !== value.user?.id || beforeSession.csrf_token !== value.csrf_token) {
        flash = { message: value.user ? 'Your active session changed.' : 'Your session ended. Sign in to manage your listings.' };
        renderRoute();
      }
      return true;
    } catch { return false; /* Offline focus must not discard forms or revive hidden contacts. */ }
  })();
  sessionCheckPromise = check;
  try { return await check; }
  finally { if (sessionCheckPromise === check) { checkingSession = false; sessionCheckPromise = null; } }
}
async function refreshOnReturn() {
  const detailOpen = exchangeUI.hasActiveDetail();
  exchangeUI.hideContacts();
  const checked = await recheckSession({ force: detailOpen });
  if (detailOpen && checked && exchangeUI.hasActiveDetail()) exchangeUI.revalidateView();
}
async function start() {
  main.setAttribute('aria-busy', 'true');
  try {
    const [session, supportedAreas] = await Promise.all([request('/api/session'), request('/api/areas')]);
    setSession(session);
    if (!Array.isArray(supportedAreas)) throw new ApiError('Supported areas could not be loaded.');
    areas = supportedAreas;
    lastSessionCheck = Date.now();
    started = true;
    await renderRoute();
  } catch (error) {
    main.replaceChildren(el('section', { class: 'page-error' }, el('h1', {}, 'Let’s get DirtDrop connected.'), el('p', {}, errorMessage(error))));
    const retry = button('Try again', 'button primary');
    retry.addEventListener('click', start);
    main.firstElementChild.append(retry);
    main.setAttribute('aria-busy', 'false');
  }
}
menuToggle.addEventListener('click', () => {
  const open = !navigation.classList.contains('is-open');
  navigation.classList.toggle('is-open', open);
  menuToggle.setAttribute('aria-expanded', String(open));
});
document.querySelector('.skip-link').addEventListener('click', event => { event.preventDefault(); main.focus(); });
window.addEventListener('hashchange', () => renderRoute());
window.addEventListener('dirtdrop-session-expired', () => {
  const { path } = currentRoute();
  flash = { message: 'Your session ended. Sign in again to continue.' };
  navigate(`/login?next=${encodeURIComponent(safeReturn(path))}`, { replace: true });
});
window.addEventListener('blur', () => exchangeUI.hideContacts());
window.addEventListener('focus', refreshOnReturn);
document.addEventListener('visibilitychange', () => { if (document.hidden) exchangeUI.hideContacts(); else refreshOnReturn(); });
window.addEventListener('pagehide', () => exchangeUI.clearPrivateView());
window.addEventListener('pageshow', async event => { if (event.persisted) { await recheckSession({ force: true }); renderRoute(); } });
start();
