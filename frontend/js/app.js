const API_BASE = new URL('../backend/api', window.location.href).toString().replace(/\/$/, '');
const TOKEN_KEY = 'endurotrack_token';
const state = {
  user: null,
  activePage: 'dashboard',
  renderId: 0
};

const entities = {
  roles: {
    title: 'Roles',
    fields: [{ name: 'name', type: 'text', required: true }]
  },
  users: {
    title: 'Users',
    fields: [
      { name: 'role_id', type: 'relation', resource: 'roles', required: true },
      { name: 'first_name', type: 'text', required: true },
      { name: 'last_name', type: 'text', required: true },
      { name: 'email', type: 'email', required: true },
      { name: 'password', type: 'password', required: true, createOnly: true }
    ]
  },
  'athlete-profiles': {
    title: 'Athlete profiles',
    fields: [
      { name: 'user_id', label: 'Athlete', type: 'relation', resource: 'users', role: 'athlete', required: true },
      { name: 'discipline', type: 'select', options: ['running', 'cycling', 'both'], required: true },
      { name: 'experience_level', type: 'text', required: true },
      { name: 'season_goal', type: 'textarea', nullable: true }
    ]
  },
  routes: {
    title: 'Routes',
    fields: [
      { name: 'created_by', type: 'relation', resource: 'users', required: true },
      { name: 'name', type: 'text', required: true },
      { name: 'discipline', type: 'select', options: ['running', 'cycling'], required: true },
      { name: 'distance_km', type: 'number', required: true },
      { name: 'elevation_gain_m', type: 'number', optional: true },
      { name: 'city', type: 'text', required: true },
      { name: 'latitude', type: 'number', nullable: true, mapPicker: true, hideInTable: true },
      { name: 'longitude', type: 'number', nullable: true, mapPicker: true, hideInTable: true }
    ]
  },
  'training-sessions': {
    title: 'Training sessions',
    fields: [
      { name: 'athlete_id', type: 'relation', resource: 'users', role: 'athlete', required: true },
      { name: 'route_id', type: 'relation', resource: 'routes', nullable: true },
      { name: 'discipline', type: 'select', options: ['running', 'cycling'], required: true },
      { name: 'session_date', type: 'date', required: true },
      { name: 'distance_km', type: 'number', required: true },
      { name: 'duration_minutes', type: 'number', required: true },
      { name: 'average_speed', type: 'number', nullable: true },
      { name: 'notes', type: 'textarea', nullable: true }
    ]
  },
  'training-plans': {
    title: 'Training plans',
    fields: [
      { name: 'coach_id', type: 'relation', resource: 'users', role: 'coach', required: true },
      { name: 'athlete_id', type: 'relation', resource: 'users', role: 'athlete', required: true },
      { name: 'route_id', type: 'relation', resource: 'routes', nullable: true },
      { name: 'title', type: 'text', required: true },
      { name: 'planned_date', type: 'date', required: true },
      { name: 'target_distance_km', type: 'number', nullable: true },
      { name: 'status', type: 'select', options: ['planned', 'completed', 'skipped'], required: true }
    ]
  },
  competitions: {
    title: 'Competitions',
    fields: [
      { name: 'created_by', type: 'relation', resource: 'users', required: true },
      { name: 'name', type: 'text', required: true },
      { name: 'discipline', type: 'select', options: ['running', 'cycling'], required: true },
      { name: 'event_date', type: 'date', required: true },
      { name: 'location', type: 'text', required: true },
      { name: 'distance_km', type: 'number', required: true },
      { name: 'registration_deadline', type: 'date', required: true }
    ]
  },
  registrations: {
    title: 'Registrations',
    fields: [
      { name: 'competition_id', type: 'relation', resource: 'competitions', required: true },
      { name: 'athlete_id', type: 'relation', resource: 'users', role: 'athlete', required: true }
    ]
  },
  'coach-recommendations': {
    title: 'Coach recommendations',
    fields: [
      { name: 'coach_id', type: 'relation', resource: 'users', role: 'coach', required: true },
      { name: 'athlete_id', type: 'relation', resource: 'users', role: 'athlete', required: true },
      { name: 'title', type: 'text', required: true },
      { name: 'content', type: 'textarea', required: true }
    ]
  }
};

const pageDetails = {
  dashboard: { title: 'Dashboard', subtitle: 'Your training overview' },
  profile: { title: 'My profile', subtitle: '' },
  coach: { title: 'Coach workspace', subtitle: 'Plans and recommendations for athletes' },
  admin: { title: 'Administration', subtitle: 'Manage platform data' }
};

document.addEventListener('DOMContentLoaded', initialize);
window.addEventListener('popstate', () => {
  navigate(window.location.hash.slice(1) || 'dashboard', 'replace');
});

async function initialize() {
  const initialPage = window.location.hash.slice(1) || 'dashboard';
  if (!sessionStorage.getItem(TOKEN_KEY)) {
    const authPage = initialPage === 'register' ? 'register' : 'login';
    navigate(authPage, 'replace');
    return;
  }
  try {
    state.user = await api('/me');
    navigate(initialPage, 'replace');
  } catch (error) {
    clearSession();
    navigate('login', 'replace');
    showToast(error.message);
  }
}

async function api(path, options = {}) {
  const headers = { Accept: 'application/json', ...(options.headers || {}) };
  const token = sessionStorage.getItem(TOKEN_KEY);
  if (token) headers.Authorization = `Bearer ${token}`;
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body)
  });
  let payload = {};
  try {
    payload = await response.json();
  } catch (error) {
    if (response.ok) throw new Error('The server returned an invalid response.');
  }

  if (response.status === 401 && !options.keepUnauthorized) {
    clearSession();
    navigate('login');
    throw new Error(payload.error || 'Please sign in again.');
  }
  if (response.status === 403) throw new Error(payload.error || 'You do not have permission to do that.');
  if (!response.ok) throw new Error(payload.error || 'The request could not be completed.');
  return payload.data === undefined ? payload : payload.data;
}

function clearSession() {
  sessionStorage.removeItem(TOKEN_KEY);
  state.user = null;
}

async function navigate(page, historyMode = 'push') {
  const authPage = page === 'login' || page === 'register';
  if (!authPage && !state.user) {
    navigate('login', historyMode);
    return;
  }
  if (!authPage && !canVisit(page)) {
    page = 'dashboard';
    showToast('This page is not available for your role.');
  }
  if (window.location.hash !== `#${page}`) {
    window.history[historyMode === 'replace' ? 'replaceState' : 'pushState'](
      { page },
      '',
      `#${page}`
    );
  }
  state.activePage = page;
  const renderId = ++state.renderId;
  document.getElementById('app').innerHTML = authPage ? renderAuth(page) : renderShell(page);

  if (authPage) {
    bindAuthForm(page);
    bindPageLinks(document.getElementById('app'));
    return;
  }

  bindShell();
  const target = document.getElementById('page-content');
  if (page === 'dashboard') {
    await renderDashboard(target);
  } else if (page === 'profile') {
    await renderEntity(target, 'athlete-profiles');
  } else if (page === 'coach') {
    target.innerHTML = `<div class="row g-3">
      ${pageCard('training-plans', 'Training plans', 'calendar3')}
      ${pageCard('coach-recommendations', 'Recommendations', 'chat-left-text')}
    </div>`;
    bindPageLinks(target);
  } else if (/^coach-athlete-profile-\d+$/.test(page)) {
    await renderCoachAthleteProfile(target, Number(page.slice('coach-athlete-profile-'.length)), renderId);
  } else if (page === 'admin') {
    target.innerHTML = `<div class="row g-3">${Object.keys(entities).map(resource =>
      pageCard(resource, entities[resource].title, 'gear')
    ).join('')}</div>`;
    bindPageLinks(target);
  } else if (entities[page]) {
    await renderEntity(target, page, renderId);
  }
}

function canVisit(page) {
  const role = state.user.role;
  if (/^coach-athlete-profile-\d+$/.test(page)) return role === 'coach';
  if (page === 'dashboard' || page === 'routes' || page === 'competitions') return true;
  if (page === 'sessions' || page === 'profile' || page === 'registrations') return role === 'athlete' || role === 'admin';
  if (page === 'coach') return role === 'coach' || role === 'admin';
  if (page === 'plans' || page === 'training-plans') return role === 'coach' || role === 'athlete' || role === 'admin';
  if (page === 'admin') return role === 'admin';
  if (page === 'athlete-profiles' || page === 'training-sessions') return role === 'athlete' || role === 'admin';
  if (page === 'training-plans' || page === 'coach-recommendations') return role === 'coach' || role === 'athlete' || role === 'admin';
  return role === 'admin' && Boolean(entities[page]);
}

function renderShell(page) {
  const details = /^coach-athlete-profile-\d+$/.test(page)
    ? { title: 'Athlete profile', subtitle: '' }
    : entities[page] || pageDetails[page] || { title: page, subtitle: '' };
  const userName = `${state.user.first_name} ${state.user.last_name}`;
  const nav = [
    navLink('dashboard', 'grid-1x2', 'Dashboard'),
    navLink('routes', 'signpost-2', 'Routes'),
    navLink('competitions', 'trophy', 'Competitions')
  ];
  if (state.user.role === 'athlete' || state.user.role === 'admin') {
    nav.push(navLink('training-sessions', 'activity', 'Training sessions'));
    nav.push(navLink('training-plans', 'calendar3', 'Training plans'));
    nav.push(navLink('registrations', 'ticket-perforated', 'Registrations'));
    nav.push(navLink('profile', 'person', 'My profile'));
  }
  if (state.user.role === 'coach' || state.user.role === 'admin') {
    nav.push(navLink('coach', 'people', 'Coach workspace'));
  }
  if (state.user.role === 'admin') nav.push(navLink('admin', 'shield-check', 'Admin panel'));

  return `<nav class="navbar navbar-expand-lg navbar-dark"><div class="container-fluid px-4">
    <a class="navbar-brand" href="#" data-page="dashboard"><span class="brand-mark">●</span> EnduroTrack</a>
    <button class="navbar-toggler" data-bs-toggle="collapse" data-bs-target="#main-nav"><span class="navbar-toggler-icon"></span></button>
    <div class="collapse navbar-collapse" id="main-nav"><div class="ms-auto d-flex align-items-center gap-3">
      <span class="text-white-50 small">${escapeHtml(userName)} · ${escapeHtml(state.user.role)}</span>
      <button type="button" id="logout-button" class="btn btn-sm btn-outline-light">Log out</button>
    </div></div>
  </div></nav>
  <div class="container-fluid"><div class="row">
    <aside class="col-lg-2 p-3 sidebar"><div class="small text-uppercase text-white-50 mb-2">Workspace</div>${nav.join('')}
    </aside>
    <main class="col-lg-10 p-3 p-md-4">${page === 'dashboard' ? '' : `<div class="d-flex justify-content-between align-items-start gap-3 mb-4"><div><h1 class="h3 mb-1">${escapeHtml(details.title)}</h1>${details.subtitle ? `<p class="text-secondary mb-0">${escapeHtml(details.subtitle)}</p>` : ''}</div><div id="page-actions"></div></div>`}<div id="page-content"><div class="text-secondary">Loading…</div></div></main>
  </div></div>`;
}

function navLink(page, icon, label) {
  return `<a href="#" data-page="${page}" class="sidebar-link ${state.activePage === page ? 'active' : ''}"><i class="bi bi-${icon} me-2"></i>${label}</a>`;
}

function pageCard(page, title, icon) {
  return `<div class="col-sm-6 col-xl-4"><a class="card p-4 h-100 text-decoration-none" href="#" data-page="${page}">
    <i class="bi bi-${icon} fs-3 text-success mb-3"></i><strong>${escapeHtml(title)}</strong>
  </a></div>`;
}

async function renderDashboard(element) {
  try {
    if (state.user.role === 'coach') {
      await renderCoachDashboard(element);
      return;
    }

    const [sessions, competitions, trainingPlans, weather] = await Promise.all([
      api('/training-sessions'),
      api('/competitions'),
      api('/training-plans'),
      loadWeather().catch(error => errorPanel(`Weather forecast unavailable: ${error.message}`))
    ]);
    if (!element.isConnected) return;
    const distance = sessions.reduce((total, item) => total + Number(item.distance_km || 0), 0);
    const latest = [...sessions].sort((a, b) => String(b.session_date).localeCompare(String(a.session_date))).slice(0, 5);
    const today = new Date().toISOString().slice(0, 10);
    const upcoming = competitions
      .filter(item => String(item.event_date) >= today)
      .sort((a, b) => String(a.event_date).localeCompare(String(b.event_date)))[0];
    element.innerHTML = `<section class="hero p-4 p-md-5 mb-4"><div class="row align-items-center"><div class="col-md-8">
      <span class="badge btn-accent mb-3">YOUR TRAINING</span><h2 class="display-5">Welcome, ${escapeHtml(state.user.first_name)}.</h2>
      <p class="lead text-white-50">Your training data and upcoming events, all in one place.</p>
      <a class="btn btn-accent" href="#" data-page="${state.user.role === 'athlete' ? 'training-sessions' : 'routes'}">Open workspace <i class="bi bi-arrow-right ms-2"></i></a>
    </div><div class="col-md-4 text-center d-none d-md-block"><i class="bi bi-bicycle display-1 text-white-50"></i></div></div></section>
    <div class="row g-3 mb-4">
      ${stat('activity', 'Recorded distance', `${distance.toFixed(1)} km`, 'training-sessions', `${sessions.length} training sessions`)}
      ${stat('calendar3', 'Training plans', String(trainingPlans.length), 'training-plans')}
      ${stat('trophy', 'Competitions', String(competitions.length), 'competitions')}
    </div>
    <div class="row g-4"><div class="col-xl-8"><div class="card p-4 h-100"><h2 class="h5 mb-3">Recent sessions</h2>${simpleTable(latest, ['session_date', 'discipline', 'distance_km', 'duration_minutes'])}</div></div>
    <div class="col-xl-4 d-flex flex-column gap-4"><div class="card weather-card p-4 flex-grow-1"><p class="small text-secondary mb-1">OPEN-METEO · SARAJEVO</p><h2 class="h5">Weather forecast</h2>${weather}</div>
    <div class="card p-4"><h2 class="h5">Upcoming competition</h2>${upcoming ? `<p class="mb-1">${escapeHtml(upcoming.name)}</p><span class="small text-secondary">${escapeHtml(upcoming.event_date)} · ${escapeHtml(upcoming.location)}</span>` : '<p class="text-secondary mb-0">No competitions available.</p>'}</div></div></div>`;
    bindPageLinks(element);
  } catch (error) {
    if (element.isConnected) element.innerHTML = errorPanel(error.message);
  }
}

async function renderCoachDashboard(element) {
  const [athletes, trainingPlans, recommendations, competitions, weather] = await Promise.all([
    api('/athletes'),
    api('/training-plans'),
    api('/coach-recommendations'),
    api('/competitions'),
    loadWeather().catch(error => errorPanel(`Weather forecast unavailable: ${error.message}`))
  ]);
  if (!element.isConnected) return;

  const connectedAthleteIds = new Set(
    [...trainingPlans, ...recommendations].map(record => Number(record.athlete_id))
  );
  const myAthletes = athletes
    .filter(athlete => connectedAthleteIds.has(Number(athlete.id)))
    .sort((a, b) => a.first_name.localeCompare(b.first_name));
  const athletesById = new Map(athletes.map(athlete => [Number(athlete.id), athlete]));
  const latestPlans = [...trainingPlans]
    .sort((a, b) => String(b.planned_date).localeCompare(String(a.planned_date)))
    .slice(0, 5);
  const today = new Date().toISOString().slice(0, 10);
  const upcoming = competitions
    .filter(item => String(item.event_date) >= today)
    .sort((a, b) => String(a.event_date).localeCompare(String(b.event_date)))[0];
  const plansTable = latestPlans.length
    ? `<div class="table-responsive"><table class="table align-middle mb-0"><thead><tr>${['Date', 'Plan', 'Athlete'].map(label => `<th>${escapeHtml(formatColumnLabel(label))}</th>`).join('')}</tr></thead><tbody>
      ${latestPlans.map(plan => {
        const athlete = athletesById.get(Number(plan.athlete_id));
        const athleteName = athlete ? `${athlete.first_name} ${athlete.last_name}` : 'Unknown athlete';
        return `<tr><td>${escapeHtml(String(plan.planned_date))}</td><td>${escapeHtml(plan.title)}</td><td>${escapeHtml(athleteName)}</td></tr>`;
      }).join('')}</tbody></table></div>`
    : '<p class="text-secondary mb-0">No training plans yet.</p>';

  element.innerHTML = `<section class="hero p-4 p-md-5 mb-4"><div class="row align-items-center"><div class="col-md-8">
      <span class="badge btn-accent mb-3">COACH WORKSPACE</span><h2 class="display-5">Welcome, ${escapeHtml(state.user.first_name)}.</h2>
      <p class="lead text-white-50">Your athletes, training plans and recommendations, all in one place.</p>
      <a class="btn btn-accent" href="#" data-page="coach">Open coach workspace <i class="bi bi-arrow-right ms-2"></i></a>
    </div><div class="col-md-4 text-center d-none d-md-block"><i class="bi bi-people display-1 text-white-50"></i></div></div></section>
    <div class="row g-3 mb-4">
      ${coachAthletesStat(myAthletes, trainingPlans, recommendations)}
      ${stat('calendar3', 'Training plans', String(trainingPlans.length), 'training-plans')}
      ${stat('chat-left-text', 'Recommendations', String(recommendations.length), 'coach-recommendations')}
    </div>
    <div class="row g-4"><div class="col-xl-7">
      <div class="card p-4 h-100"><div class="d-flex justify-content-between align-items-center gap-3 mb-3"><h2 class="h5 mb-0">Training plans</h2><a href="#" data-page="training-plans" class="btn btn-outline-primary btn-sm">View all plans <i class="bi bi-arrow-right ms-1"></i></a></div>
      ${plansTable}</div></div>
    <div class="col-xl-5"><div class="card weather-card p-4 mb-4"><p class="small text-secondary mb-1">OPEN-METEO · SARAJEVO</p><h2 class="h5">Weather forecast</h2>${weather}</div>
      <div class="card p-4"><h2 class="h5">Upcoming competition</h2>${upcoming ? `<p class="mb-1">${escapeHtml(upcoming.name)}</p><span class="small text-secondary">${escapeHtml(upcoming.event_date)} · ${escapeHtml(upcoming.location)}</span>` : '<p class="text-secondary mb-0">No competitions available.</p>'}</div>
    </div></div>`;
  bindPageLinks(element);
}

function coachAthletesStat(athletes, trainingPlans, recommendations) {
  const singleAthlete = athletes.length === 1 ? athletes[0] : null;
  const profilePage = singleAthlete ? `coach-athlete-profile-${Number(singleAthlete.id)}` : '';
  const cardTag = singleAthlete ? 'a' : 'div';
  const cardAttributes = singleAthlete ? `href="#${profilePage}" data-page="${profilePage}"` : '';
  const cardLinkClass = singleAthlete ? ' stat-card-link text-decoration-none text-reset' : '';
  const athleteLinks = athletes.length
    ? `<div class="athlete-link-list mt-3">${athletes.map(athlete => {
      const plansCount = trainingPlans.filter(plan => Number(plan.athlete_id) === Number(athlete.id)).length;
      const recommendationsCount = recommendations.filter(item => Number(item.athlete_id) === Number(athlete.id)).length;
      const name = escapeHtml(`${athlete.first_name} ${athlete.last_name}`);
      const counts = `${plansCount} ${plansCount === 1 ? 'plan' : 'plans'} · ${recommendationsCount} ${recommendationsCount === 1 ? 'recommendation' : 'recommendations'}`;
      return singleAthlete
        ? `<div><span class="fw-semibold">${name}</span><span class="d-block small text-secondary">${counts}</span></div>`
        : `<a href="#coach-athlete-profile-${Number(athlete.id)}" data-page="coach-athlete-profile-${Number(athlete.id)}" class="btn btn-outline-primary btn-sm athlete-profile-link"><span>${name}</span><span class="small text-secondary">${counts}</span></a>`;
    }).join('')}</div>`
    : '<p class="small text-secondary mt-2 mb-0">No linked athletes yet.</p>';
  return `<div class="col-sm-6 col-xl-4"><${cardTag} ${cardAttributes} class="card stat-card p-3${cardLinkClass}">
    <div class="d-flex justify-content-between align-items-start"><div><p class="text-secondary small mb-2">My athletes</p><h3 class="h4 mb-0">${athletes.length}</h3></div>
    <div class="stat-icon"><i class="bi bi-people"></i></div></div>${athleteLinks}</${cardTag}></div>`;
}

async function renderCoachAthleteProfile(element, athleteId, renderId) {
  try {
    const athlete = await api(`/coach/athletes/${athleteId}/profile`);
    if (!element.isConnected || renderId !== state.renderId) return;
    const fullName = `${athlete.first_name} ${athlete.last_name}`;
    element.innerHTML = `<div class="card p-4"><div class="d-flex justify-content-between align-items-start gap-3 mb-4">
      <div><h2 class="h4 mb-1">${escapeHtml(fullName)}</h2><p class="text-secondary mb-0">Athlete profile</p></div>
      <a href="#" data-page="dashboard" class="btn btn-outline-primary btn-sm">Back to dashboard</a></div>
      <div class="row g-3">
        <div class="col-md-4"><p class="small text-secondary mb-1">Discipline</p><strong>${escapeHtml(athlete.discipline || 'Not set')}</strong></div>
        <div class="col-md-4"><p class="small text-secondary mb-1">Experience level</p><strong>${escapeHtml(athlete.experience_level || 'Not set')}</strong></div>
        <div class="col-md-4"><p class="small text-secondary mb-1">Season goal</p><strong>${escapeHtml(athlete.season_goal || 'Not provided')}</strong></div>
      </div></div>`;
    bindPageLinks(element);
  } catch (error) {
    if (element.isConnected && renderId === state.renderId) element.innerHTML = errorPanel(error.message);
  }
}

async function loadWeather() {
  const date = new Date().toISOString().slice(0, 10);
  const data = await api(`/weather?latitude=43.8563&longitude=18.4131&date=${encodeURIComponent(date)}`);
  const temperature = data.temperature_max_c ?? '—';
  const wind = data.wind_speed_max_kmh ?? '—';
  return `<p class="mb-1">${escapeHtml(String(temperature))}°C max</p><span class="text-secondary small">Wind ${escapeHtml(String(wind))} km/h · ${escapeHtml(date)}</span>`;
}

function stat(icon, label, value, page, detail = '') {
  const isLink = Boolean(page && canVisit(page));
  const tag = isLink ? 'a' : 'div';
  const attributes = isLink ? `href="#${page}" data-page="${page}"` : '';
  const linkClass = isLink ? ' stat-card-link' : '';
  return `<div class="col-sm-6 col-xl-4"><${tag} ${attributes} class="card stat-card p-3 h-100${linkClass} text-decoration-none text-reset"><div class="d-flex justify-content-between">
    <div><p class="text-secondary small mb-2">${escapeHtml(label)}</p><h3 class="h4 mb-0">${value}</h3>${detail ? `<p class="small text-secondary mt-2 mb-0">${escapeHtml(detail)}</p>` : ''}</div>
    <div class="stat-icon"><i class="bi bi-${icon}"></i></div></div></${tag}></div>`;
}

async function renderEntity(element, resource, renderId = state.renderId) {
  try {
    const records = await api(`/${resource}`);
    if (!element.isConnected || renderId !== state.renderId) return;
    const definition = entities[resource];
    const relationLabels = await loadRelationLabels(definition.fields);
    if (!element.isConnected || renderId !== state.renderId) return;
    const tableFields = definition.fields.filter(field => !field.createOnly && !field.hideInTable);
    const canAdd = canCreate(resource);
    const pageActions = document.getElementById('page-actions');
    if (pageActions) {
      pageActions.innerHTML = canAdd ? '<button class="btn btn-primary" type="button" id="add-record"><i class="bi bi-plus-lg me-2"></i>Add record</button>' : '';
      pageActions.querySelector('#add-record')?.addEventListener('click', () => openRecordForm(resource));
    }
    element.innerHTML = `<div class="card p-2 p-md-3"><div class="table-responsive">${records.length ? entityTable(records, tableFields, relationLabels, resource) : '<p class="text-secondary p-3 mb-0">No records found.</p>'}</div></div>
    <div id="record-modal-container"></div>`;
    element.querySelectorAll('[data-edit-id]').forEach(button => button.addEventListener('click', () => {
      const record = records.find(item => String(item.id) === button.dataset.editId);
      if (record) openRecordForm(resource, record);
    }));
    element.querySelectorAll('[data-delete-id]').forEach(button => button.addEventListener('click', () => {
      const record = records.find(item => String(item.id) === button.dataset.deleteId);
      if (record) deleteRecord(resource, record);
    }));
  } catch (error) {
    if (element.isConnected && renderId === state.renderId) element.innerHTML = errorPanel(error.message);
  }
}

async function loadRelationLabels(fields) {
  const relations = fields.filter(field => field.type === 'relation');
  const recordsByResource = new Map();
  const labels = await Promise.all(relations.map(async field => {
    let recordsPromise = recordsByResource.get(field.resource);
    if (!recordsPromise) {
      if (field.resource === 'users' && state.user.role !== 'admin') {
        recordsPromise = state.user.role === 'athlete'
          ? Promise.resolve([state.user])
          : api('/athletes').then(records => [...records, state.user]);
      } else {
        recordsPromise = api(`/${field.resource}`);
      }
      recordsByResource.set(field.resource, recordsPromise);
    }
    let records = await recordsPromise;

    if (field.role) {
      records = records.filter(record => record.role === undefined || record.role === field.role);
    }
    return [field.name, new Map(records.map(record => [
      String(record.id),
      relatedRecordLabel(field.resource, record)
    ]))];
  }));
  return Object.fromEntries(labels);
}

function relatedRecordLabel(resource, record) {
  if (resource === 'users' || resource === 'athletes') {
    return `${record.first_name || ''} ${record.last_name || ''}`.trim() || record.email || 'Unknown';
  }
  return record.name || record.title || 'Unknown';
}

function fieldLabel(field) {
  const label = field.label || field.name.replace(/_id$/, '').replaceAll('_', ' ');
  return formatColumnLabel(label);
}

function formatColumnLabel(label) {
  const normalized = String(label).replaceAll('_', ' ').trim().toLowerCase();
  return normalized ? normalized[0].toUpperCase() + normalized.slice(1) : '';
}

function entityTable(records, fields, relationLabels, resource) {
  return `<table class="table align-middle mb-0"><thead><tr>${fields.map(field => `<th>${escapeHtml(fieldLabel(field))}</th>`).join('')}<th>${escapeHtml(formatColumnLabel('Actions'))}</th></tr></thead>
    <tbody>${records.map(record => `<tr>${fields.map(field => {
      const value = record[field.name];
      const displayValue = field.type === 'relation'
        ? value == null ? '—' : relationLabels[field.name].get(String(value)) || 'Unknown'
        : value == null ? '' : String(value);
      return `<td>${escapeHtml(displayValue)}</td>`;
    }).join('')}
      <td class="text-nowrap">${canEdit(resource, record) ? `<button class="btn btn-sm btn-outline-primary me-1" data-edit-id="${Number(record.id)}" type="button">Edit</button><button class="btn btn-sm btn-outline-danger" data-delete-id="${Number(record.id)}" type="button">Delete</button>` : '<span class="text-secondary small">View only</span>'}</td>
    </tr>`).join('')}</tbody></table>`;
}

function canCreate(resource) {
  if (state.user.role === 'admin') return true;
  if (resource === 'routes') return true;
  if (resource === 'athlete-profiles' || resource === 'training-sessions' || resource === 'registrations') return state.user.role === 'athlete';
  return (resource === 'training-plans' || resource === 'coach-recommendations') && state.user.role === 'coach';
}

function canEdit(resource, record) {
  if (state.user.role === 'admin') return true;
  const userId = Number(state.user.id);
  const ownerField = {
    'athlete-profiles': 'user_id',
    routes: 'created_by',
    'training-sessions': 'athlete_id',
    'training-plans': 'coach_id',
    registrations: 'athlete_id',
    'coach-recommendations': 'coach_id'
  }[resource];
  return Boolean(ownerField && Number(record[ownerField]) === userId && canCreate(resource));
}

async function openRecordForm(resource, record = null) {
  const definition = entities[resource];
  const editing = Boolean(record);
  const visibleFields = definition.fields.filter(field => {
    const ownerField = ['user_id', 'created_by', 'athlete_id', 'coach_id'].includes(field.name);
    return state.user.role === 'admin' || !ownerField;
  });
  let formFields;
  try {
    formFields = await Promise.all(visibleFields.map(async field => renderFormField(field, record, editing)));
  } catch (error) {
    showToast(error.message);
    return;
  }
  const host = document.getElementById('record-modal-container');
  if (!host) return;
  host.innerHTML = `<div class="modal fade" id="record-modal" tabindex="-1" aria-hidden="true"><div class="modal-dialog modal-lg modal-dialog-scrollable">
    <div class="modal-content"><form id="record-form" class="modal-form"><div class="modal-header"><h2 class="modal-title h5">${editing ? 'Edit' : 'Add'} ${escapeHtml(definition.title)}</h2><button class="btn-close" type="button" data-bs-dismiss="modal" aria-label="Close"></button></div>
    <div class="modal-body">${formFields.join('')}<div id="form-error" class="alert alert-danger d-none" role="alert"></div></div>
    <div class="modal-footer"><button class="btn btn-light" type="button" data-bs-dismiss="modal">Cancel</button><button class="btn btn-primary" id="save-record" type="submit">Save</button></div></form></div></div></div>`;
  const modalElement = host.querySelector('#record-modal');
  if (modalElement.querySelector('[data-no-options]')) {
    modalElement.querySelector('#save-record').disabled = true;
  }
  const modal = new bootstrap.Modal(modalElement);
  if (resource === 'routes') {
    modalElement.addEventListener('shown.bs.modal', () => initializeRouteMap(record), { once: true });
  }
  modal.show();
  host.querySelector('#record-form').addEventListener('submit', async event => {
    event.preventDefault();
    const form = event.currentTarget;
    const payload = {};
    for (const field of visibleFields) {
      const input = form.elements.namedItem(field.name);
      if (!input || (field.createOnly && editing && !input.value)) continue;
      if (!input.value && field.optional) continue;
      if (!input.value && field.nullable) {
        payload[field.name] = null;
      } else if (field.type === 'number' || field.type === 'relation') {
        payload[field.name] = Number(input.value);
      } else {
        payload[field.name] = input.value;
      }
    }
    try {
      await api(`/${resource}${editing ? `/${record.id}` : ''}`, {
        method: editing ? 'PATCH' : 'POST',
        body: payload
      });
      modal.hide();
      showToast(`${definition.title} saved.`);
      await renderEntity(document.getElementById('page-content'), resource);
    } catch (error) {
      const errorElement = form.querySelector('#form-error');
      errorElement.textContent = error.message;
      errorElement.classList.remove('d-none');
    }
  });
}

async function renderFormField(field, record, editing) {
  const value = record && record[field.name] != null ? String(record[field.name]) : '';
  const required = field.required && !field.createOnly || field.required && !editing;
  const label = escapeHtml(fieldLabel(field));
  let input;
  if (field.mapPicker) {
    if (field.name !== 'latitude') return '';
    const longitude = record && record.longitude != null ? String(record.longitude) : '';
    return `<div class="mb-3"><label class="form-label" for="route-location-map">Location on map</label>
      <p class="form-text" id="route-location-status">Click the map to pin the route location. You can drag the marker to adjust it.</p>
      <div id="route-location-map" class="route-location-map" role="application" aria-label="Select route location on map"></div>
      <input type="hidden" name="latitude" value="${escapeHtml(value)}">
      <input type="hidden" name="longitude" value="${escapeHtml(longitude)}"></div>`;
  }
  if (field.type === 'select') {
    input = `<select class="form-select" name="${field.name}" ${required ? 'required' : ''}>
      <option value="">Select…</option>${field.options.map(option => `<option value="${escapeHtml(option)}" ${value === option ? 'selected' : ''}>${escapeHtml(option)}</option>`).join('')}
    </select>`;
  } else if (field.type === 'relation') {
    let resource = field.resource;
    if (resource === 'users' && state.user.role !== 'admin') resource = 'athletes';
    let options = await api(`/${resource}`);
    if (field.role && resource === 'users') {
      options = options.filter(option => option.role === undefined || option.role === field.role);
    }
    if (!editing && resource === 'users' && field.name === 'user_id' && field.role === 'athlete') {
      const profiles = await api('/athlete-profiles');
      const usersWithProfiles = new Set(profiles.map(profile => Number(profile.user_id)));
      options = options.filter(option => !usersWithProfiles.has(Number(option.id)));
    }
    const noOptions = options.length === 0 && !field.nullable;
    const emptyMessage = noOptions
      ? field.name === 'user_id' && field.role === 'athlete'
        ? '<div class="form-text">All athletes already have profiles. Edit an existing profile instead.</div>'
        : '<div class="form-text">No available records. Add the related record first.</div>'
      : '';
    input = `<select class="form-select" name="${field.name}" ${required ? 'required' : ''}>
      ${field.nullable ? '<option value="">None</option>' : noOptions ? '<option value="">No available records</option>' : '<option value="">Select…</option>'}
      ${options.map(option => {
        const labelText = option.name || `${option.first_name || ''} ${option.last_name || ''}`.trim() || `#${option.id}`;
        return `<option value="${Number(option.id)}" ${value === String(option.id) ? 'selected' : ''}>${escapeHtml(labelText)}</option>`;
      }).join('')}
    </select>${noOptions ? emptyMessage : ''}`;
    if (noOptions) input = input.replace('<select ', '<select disabled data-no-options ');
  } else if (field.type === 'textarea') {
    input = `<textarea class="form-control" name="${field.name}" rows="3" ${required ? 'required' : ''}>${escapeHtml(value)}</textarea>`;
  } else {
    const type = field.type;
    const placeholder = field.createOnly && editing ? 'Leave blank to keep current password' : '';
    input = `<input class="form-control" name="${field.name}" type="${type}" value="${escapeHtml(value)}" placeholder="${placeholder}" ${required ? 'required' : ''} ${field.type === 'password' ? 'minlength="8" maxlength="72"' : ''} ${field.type === 'number' ? 'step="any"' : ''}>`;
  }
  return `<div class="mb-3"><label class="form-label">${label}</label>${input}</div>`;
}

function initializeRouteMap(record) {
  const mapElement = document.getElementById('route-location-map');
  const status = document.getElementById('route-location-status');
  const latitudeField = document.querySelector('#record-form [name="latitude"]');
  const longitudeField = document.querySelector('#record-form [name="longitude"]');
  if (!mapElement || !status || !latitudeField || !longitudeField) return;
  if (!window.L) {
    status.textContent = 'The map could not be loaded. Check your internet connection and try again.';
    return;
  }

  const latitude = Number(record && record.latitude);
  const longitude = Number(record && record.longitude);
  const hasSavedLocation = record
    && record.latitude != null
    && record.longitude != null
    && Number.isFinite(latitude)
    && Number.isFinite(longitude)
    && latitude >= -90
    && latitude <= 90
    && longitude >= -180
    && longitude <= 180;
  const initialPoint = hasSavedLocation ? [latitude, longitude] : [43.8563, 18.4131];
  const map = L.map(mapElement).setView(initialPoint, hasSavedLocation ? 14 : 12);
  const tiles = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>'
  }).addTo(map);
  let marker = hasSavedLocation
    ? L.marker(initialPoint, { draggable: true }).addTo(map)
    : null;

  const saveLocation = point => {
    if (!marker) {
      marker = L.marker(point, { draggable: true }).addTo(map);
      marker.on('dragend', () => saveLocation(marker.getLatLng()));
    } else {
      marker.setLatLng(point);
    }
    const selectedPoint = marker.getLatLng();
    latitudeField.value = selectedPoint.lat.toFixed(7);
    longitudeField.value = selectedPoint.lng.toFixed(7);
    status.textContent = 'Route location selected on map.';
  };

  if (marker) {
    marker.on('dragend', () => saveLocation(marker.getLatLng()));
    status.textContent = 'Saved location shown. Click the map or drag the marker to change it.';
  }
  map.on('click', event => saveLocation(event.latlng));
  tiles.on('tileerror', () => {
    status.textContent = 'Map tiles could not be loaded. Check your internet connection.';
  });
  window.setTimeout(() => map.invalidateSize(), 150);
}

async function deleteRecord(resource, record) {
  if (!window.confirm(`Delete this ${entities[resource].title.toLowerCase()} record?`)) return;
  try {
    await api(`/${resource}/${record.id}`, { method: 'DELETE' });
    showToast('Record deleted.');
    await renderEntity(document.getElementById('page-content'), resource);
  } catch (error) {
    showToast(error.message);
  }
}

function simpleTable(records, fields) {
  if (!records.length) return '<p class="text-secondary mb-0">No training sessions recorded.</p>';
  return `<div class="table-responsive"><table class="table align-middle mb-0"><thead><tr>${fields.map(field => `<th>${escapeHtml(formatColumnLabel(field))}</th>`).join('')}</tr></thead>
    <tbody>${records.map(record => `<tr>${fields.map(field => `<td>${escapeHtml(String(record[field] ?? ''))}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}

function renderAuth(mode) {
  const isLogin = mode === 'login';
  return `<div class="auth-page d-flex align-items-center p-3"><div class="auth-card w-100"><div class="text-center text-white mb-4">
    <h1 class="h2"><span class="brand-mark">●</span> EnduroTrack</h1><p class="text-white-50">Train smarter. Track progress.</p></div>
    <div class="card p-4 p-md-5"><h2 class="h4">${isLogin ? 'Welcome back' : 'Create your account'}</h2>
    <p class="text-secondary">${isLogin ? 'Sign in to your training workspace.' : 'Start tracking your running and cycling progress.'}</p>
    <form id="auth-form">${isLogin ? '' : `<div class="row g-2">
      <div class="col-6"><label class="form-label" for="first-name">First name</label><input id="first-name" name="first_name" class="form-control" required></div>
      <div class="col-6"><label class="form-label" for="last-name">Last name</label><input id="last-name" name="last_name" class="form-control" required></div>
    </div>`}
    <label class="form-label mt-3" for="auth-email">Email</label><input id="auth-email" name="email" class="form-control mb-3" type="email" required>
    <label class="form-label" for="auth-password">Password</label><input id="auth-password" name="password" class="form-control mb-3" type="password" minlength="8" maxlength="72" required>
    ${isLogin ? '' : `<label class="form-label" for="discipline">Main discipline</label><select id="discipline" name="discipline" class="form-select mb-4">
      <option value="both">Running and cycling</option><option value="running">Running</option><option value="cycling">Cycling</option></select>`}
    <div id="auth-error" class="alert alert-danger d-none" role="alert"></div>
    <button class="btn btn-primary w-100" type="submit">${isLogin ? 'Sign in' : 'Create account'}</button></form>
    <p class="text-center text-secondary small mt-4 mb-0">${isLogin ? 'New to EnduroTrack?' : 'Already have an account?'}
      <a href="#" data-page="${isLogin ? 'register' : 'login'}">${isLogin ? 'Create an account' : 'Sign in'}</a></p></div></div></div>`;
}

function bindAuthForm(mode) {
  document.getElementById('auth-form').addEventListener('submit', async event => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const payload = Object.fromEntries(form.entries());
    try {
      const result = await api(`/auth/${mode}`, { method: 'POST', body: payload, keepUnauthorized: true });
      sessionStorage.setItem(TOKEN_KEY, result.token);
      state.user = result.user;
      navigate('dashboard');
    } catch (error) {
      const errorElement = document.getElementById('auth-error');
      errorElement.textContent = error.message;
      errorElement.classList.remove('d-none');
    }
  });
}

function bindShell() {
  bindPageLinks(document.getElementById('app'));
  document.getElementById('logout-button').addEventListener('click', () => {
    clearSession();
    navigate('login');
  });
}

function bindPageLinks(root) {
  root.querySelectorAll('[data-page]').forEach(link => link.addEventListener('click', event => {
    event.preventDefault();
    navigate(link.dataset.page);
  }));
}

function errorPanel(message) {
  return `<div class="alert alert-danger" role="alert">${escapeHtml(message)}</div>`;
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, character => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  })[character]);
}

function showToast(message) {
  const container = document.getElementById('toast-container');
  if (!container || !window.bootstrap) {
    window.alert(message);
    return;
  }
  const toast = document.createElement('div');
  toast.className = 'toast align-items-center text-bg-dark border-0';
  toast.innerHTML = `<div class="d-flex"><div class="toast-body">${escapeHtml(message)}</div><button class="btn-close btn-close-white me-2 m-auto" data-bs-dismiss="toast"></button></div>`;
  container.appendChild(toast);
  const instance = new bootstrap.Toast(toast, { delay: 3200 });
  instance.show();
  toast.addEventListener('hidden.bs.toast', () => toast.remove());
}
