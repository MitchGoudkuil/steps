import { arrow, pic, scene, still } from './scenes.js';
import { api, cached, flush, isPending, listen, load, local, save } from './store.js';
import * as push from './push.js';

// ---------- Datums ----------
const pad = n => String(n).padStart(2, '0');
const key = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const from = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
const plus = (k, n) => { const d = from(k); d.setDate(d.getDate() + n); return key(d); };
// Tot 04:00 hoort bij de dag ervoor, zodat laat invullen op de goede dag terechtkomt
const today = () => { const d = new Date(); if (d.getHours() < 4) d.setDate(d.getDate() - 1); return key(d); };
const long = k => from(k).toLocaleDateString('nl-NL', { weekday: 'long', day: 'numeric', month: 'long' });
const up = t => t[0].toUpperCase() + t.slice(1);
const name = k => k === today() ? 'vandaag' : k === plus(today(), -1) ? 'gisteren' : long(k);

// ---------- Gegevens ----------
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const isMorning = () => { const h = new Date().getHours(); return h >= 4 && h < 17; };
const S = { view: 'laden', day: false, dump: '', draft: '', lines: [], days: {}, items: [], list: 'Kopen', reminder: '21:00', pushKey: '', push: 'uit', error: '' };
const reset = () => { S.date = S.sel = S.opened = today(); S.month = today().slice(0, 7); };
reset();

const empty = () => ({ good: '', trait: '', steps: [], loose: [], dumped: false });
const day = k => S.days[k] ?? empty();
const has = k => { const d = day(k); return !!(d.good.trim() || d.trait.trim() || d.steps.length || d.loose.length || d.dumped); };
/** Wijzigt een dag en slaat hem op. */
const change = (k, fn, wait) => { const d = S.days[k] ??= empty(); fn(d); save(`/days/${k}`, d, wait); };
const saveItem = ({ id, list, text, done }) => save(`/items/${id}`, { list, text, done });
const addItem = (list, text) => { const x = { id: crypto.randomUUID(), list, text, done: false }; S.items.unshift(x); saveItem(x); };
const inList = list => S.items.filter(x => x.list === list);
const addStep = text => {
  const t = text.trim();
  if (t && !day(S.date).steps.some(x => x.t === t)) change(S.date, d => d.steps.push({ t, d: false }));
};

// ---------- Schermen ----------
const gearIcon = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/></svg>';
const gear = `<button class="gear" data-go="instellingen" aria-label="Instellingen">${gearIcon}</button>`;
const back = to => `<button class="back" data-go="${to}" aria-label="Terug">${arrow}</button>`;
const strip = (what, to, fit) => `<div class="pic strip">${scene('night', what, fit)}${back(to)}<span class="date">${up(S.date === today() ? long(S.date) : name(S.date))}</span></div>`;
const dots = n => { const all = S.date === today() ? [1, 2, 3] : [1, 2]; return `<div class="dots" role="img" aria-label="Stap ${n} van ${all.length}">${all.map(i => `<i class="${i === n ? 'on' : ''}"></i>`).join('')}</div>`; };
const ideas = () => [...inList('Doen').filter(x => !x.done).map(x => x.text).slice(0, 3), 'Eén appje beantwoorden', 'Tien minuten naar buiten', 'Mijn sportkleren klaarleggen']
  .filter((t, i, all) => all.indexOf(t) === i && !day(S.date).steps.some(x => x.t === t)).slice(0, 5);
const check = (act, i, text, done) => `<button class="check" data-act="${act}" data-i="${i}" aria-pressed="${!!done}"><i></i><span>${esc(text)}</span></button>`;
const greeting = () => { const h = new Date().getHours(); return h < 4 ? 'Goedenacht' : h < 12 ? 'Goedemorgen' : h < 18 ? 'Goedemiddag' : 'Goedenavond'; };

const views = {
  laden: () => `${pic('night', 'tent', 'hero')}<p>Even laden.</p>`,

  offline: () => `${pic('night', 'sleep', 'hero')}<h1>Geen verbinding</h1><p>Steps kan je gegevens nu niet ophalen.</p>
    <div class="end"><button class="go" data-act="retry">Probeer opnieuw</button></div>`,

  inloggen: () => `${pic('night', 'tent', 'hero')}<h1>Steps</h1>
    <form id="login" style="display:grid;gap:14px"><input type="text" name="username" autocomplete="username" value="Steps" hidden>
    <label>Wachtwoord<input id="password" type="password" autocomplete="current-password" required></label>
    ${S.error ? `<p class="error" role="alert">${esc(S.error)}</p>` : ''}
    <div class="end"><button class="go">Inloggen ${arrow}</button></div></form>`,

  avond() {
    const d = day(today()), n = d.steps.length;
    const rows = [
      [d.dumped, 'Hoofd leeggemaakt', 'Hoofd leegmaken'],
      [d.good.trim() || d.trait.trim(), 'Dagboek ingevuld', 'Dagboek invullen'],
      [n, n > 1 ? `${n} stappen voor morgen gekozen` : 'Stap voor morgen gekozen', 'Stappen voor morgen kiezen'],
    ];
    return `<div class="pic hero">${scene('night', 'tent')}${gear}</div><h1>${up(long(today()))}</h1>
      <ul class="day-list">${rows.map(([ok, yes, no]) => `<li><i class="${ok ? 'on' : ''}"></i><span>${ok ? yes : no}</span></li>`).join('')}</ul>
      <div class="end"><button class="go" data-act="fill" data-k="${today()}">${rows.every(r => r[0]) ? 'Aanvullen' : has(today()) ? 'Verder invullen' : 'Vandaag invullen'} ${arrow}</button></div>
      ${S.push === 'uit' ? `<div class="item"><span>Wil je elke avond om ${esc(S.reminder)} een melding?</span><button data-act="pushOn">Meldingen aanzetten</button></div>`
        : S.push === 'homescreen' ? '<p>Voor de avondmelding zet je Steps eerst op je homescreen. Tik in Safari op Deel en dan op Zet op beginscherm.</p>' : ''}`;
  },

  leeg: () => `${strip('hut', 'avond')}${dots(1)}<h1>Wat spookt er rond?</h1><p>Zet elk ding op een nieuwe regel. Het hoeft niet netjes.</p>
    <textarea id="dump" rows="5" maxlength="50000" aria-label="Wat spookt er rond?" placeholder="Iets wat je wilt kopen, iemand die je nog moet appen">${esc(S.dump)}</textarea>
    <div class="end"><button class="go" data-act="sort">Verder ${arrow}</button><button class="quiet" data-go="dagboek">Overslaan</button></div>`,

  sorteren: () => `${strip('hut', 'leeg')}${dots(1)}<h1>Moet er iets op een lijst?</h1><p>Wat je laat staan, is ook goed. Je vindt het terug in je kalender.</p>
    <ul>${S.lines.map((l, i) => `<li class="item"><span>${esc(l.t)}</span><div class="row">${['Kopen', 'Doen'].map(k => `<button data-act="put" data-i="${i}" data-k="${k}" aria-pressed="${l.k === k}">${k}</button>`).join('')}</div></li>`).join('')}</ul>
    <div class="end"><button class="go" data-act="sorted">Verder ${arrow}</button></div>`,

  dagboek: () => `${strip('', 'leeg', 'YMid')}${dots(2)}<h1>Wat was er goed ${S.date === today() ? 'vandaag' : 'die dag'}?</h1><p>Eén zin is genoeg. Klein telt ook.</p>
    <label>Dit was positief<textarea id="good" maxlength="5000">${esc(day(S.date).good)}</textarea></label>
    <label>Welke eigenschap van jou hoorde daarbij?<input id="trait" maxlength="500" autocomplete="off" placeholder="Bijvoorbeeld: geduldig" value="${esc(day(S.date).trait)}"></label>
    <div class="end"><button class="go" data-act="diary">Verder ${arrow}</button><button class="quiet" data-act="diary">Overslaan</button></div>`,

  stap() {
    const { steps } = day(S.date);
    return `${strip('tent', 'dagboek')}${dots(3)}<h1>Wat wil je morgen doen?</h1><p>Eén kleine stap is genoeg. Meer mag ook.</p>
      ${steps.length ? `<ul class="steps">${steps.map((x, i) => `<li><span>${i ? '' : '<small>Deze eerst</small>'}${esc(x.t)}</span><button data-act="drop" data-i="${i}" aria-label="Verwijder ${esc(x.t)}"><svg viewBox="0 0 18 18" aria-hidden="true"><path d="M3 3L15 15M15 3L3 15"/></svg></button></li>`).join('')}</ul>` : ''}
      <form id="addstep" class="row"><input id="draft" maxlength="2000" autocomplete="off" aria-label="Stap voor morgen" placeholder="${steps.length ? 'Nog een stap' : 'Een kleine stap'}" value="${esc(S.draft)}"><button>Voeg toe</button></form>
      ${ideas().length ? `<p>Of kies er een</p><div class="chips">${ideas().map(t => `<button data-act="pick" data-t="${esc(t)}">${esc(t)}</button>`).join('')}</div>` : ''}
      <div class="end"><button class="go" data-act="finish">Klaar ${arrow}</button><button class="quiet" data-act="nostep">Morgen geen stappen</button></div>`;
  },

  klaar: () => `${pic('night', 'sleep', 'hero')}<h1>Klaar, het staat genoteerd.</h1><p>Je hoeft het niet meer te onthouden. Leg je telefoon maar weg. Slaap lekker.</p>`,

  // De stappen van vandaag zijn gisteravond gekozen
  ochtend() {
    const { steps } = day(plus(today(), -1));
    const status = steps.every(x => x.d) ? 'Gedaan. De rest van de dag is van jou.' : steps.some(x => x.d) ? 'Mooi, je bent begonnen. De rest mag, maar hoeft niet.' : 'Lukt het vandaag niet, dan is dat ook goed.';
    return `<div class="pic hero">${scene('day', 'hiker')}${gear}</div><h1>${greeting()}</h1><p>${up(long(today()))}</p>
      ${steps.length ? `<p>Begin met deze stap. Dat is genoeg.</p>${check('did', 0, steps[0].t, steps[0].d)}
        ${steps.length > 1 ? `<h2>Als je meer wilt doen</h2><ul>${steps.slice(1).map((x, i) => `<li>${check('did', i + 1, x.t, x.d)}</li>`).join('')}</ul>` : ''}
        <p role="status">${status}</p>` : '<p>Er staan geen stappen voor vandaag. Dat mag.</p>'}`;
  },

  lijsten() {
    const items = inList(S.list);
    return `<h1>Lijsten</h1><div class="tiles">${['Kopen', 'Doen'].map(k => `<button class="pic tile" data-act="tab" data-k="${k}" aria-pressed="${S.list === k}">${still(k, S.day)}<span class="cap"><b class="serif">${k}</b><span>${inList(k).filter(x => !x.done).length} open</span></span></button>`).join('')}</div>
      <h2>${S.list}</h2><form id="add" class="row"><input id="new" maxlength="2000" autocomplete="off" aria-label="Toevoegen aan ${S.list}" placeholder="Iets toevoegen"><button class="go">Zet erbij</button></form>
      ${items.length ? `<ul>${items.map(x => `<li>${check('tick', x.id, x.text, x.done)}</li>`).join('')}</ul>` : '<p>Deze lijst is nog leeg.</p>'}
      ${items.some(x => x.done) ? '<div class="end"><button class="quiet" data-act="clean">Haal afgevinkte weg</button></div>' : ''}`;
  },

  kalender() {
    const [y, m] = S.month.split('-').map(Number), first = new Date(y, m - 1, 1), count = new Date(y, m, 0).getDate();
    const k = S.sel, d = day(k), now = today();
    const good = Object.keys(S.days).filter(x => S.days[x].good.trim()).sort().reverse().slice(0, 30);
    const cell = i => {
      const q = `${S.month}-${pad(i + 1)}`;
      return `<button data-act="day" data-k="${q}" class="${has(q) ? 'full ' : ''}${q === now ? 'now' : ''}" aria-pressed="${q === k}" aria-label="${long(q)}${has(q) ? ', ingevuld' : ''}" ${q > now ? 'disabled' : ''} ${i ? '' : `style="grid-column:${(first.getDay() + 6) % 7 + 1}"`}>${i + 1}</button>`;
    };
    const cards = [
      (d.good.trim() || d.trait.trim()) && `<p>Goed moment</p>${d.good.trim() ? `<b class="serif">${esc(d.good)}</b>` : ''}${d.trait.trim() ? `<span>Eigenschap: ${esc(d.trait)}</span>` : ''}`,
      d.loose.length && `<p>Van je af geschreven</p>${d.loose.map(x => `<span>${esc(x)}</span>`).join('')}`,
      d.steps.length && `<p>${d.steps.length > 1 ? 'Stappen' : 'Stap'} voor de dag erna</p>${d.steps.map(x => `<span>${esc(x.t)}${x.d ? ' (gedaan)' : ''}</span>`).join('')}`,
    ].filter(Boolean);
    return `<div class="month"><h1>${up(first.toLocaleDateString('nl-NL', { month: 'long', year: 'numeric' }))}</h1><button data-act="month" data-n="-1" aria-label="Vorige maand">${arrow}</button><button data-act="month" data-n="1" aria-label="Volgende maand" ${S.month >= now.slice(0, 7) ? 'disabled' : ''}>${arrow}</button></div>
      <div class="cal">${['ma', 'di', 'wo', 'do', 'vr', 'za', 'zo'].map(x => `<span aria-hidden="true">${x}</span>`).join('')}${Array.from({ length: count }, (_, i) => cell(i)).join('')}</div>
      <h2>${k === now ? `Vandaag, ${long(k)}` : up(long(k))}</h2>
      ${cards.map(c => `<div class="item">${c}</div>`).join('') || `<p>${d.dumped ? 'Je hebt je hoofd leeggemaakt. Alles staat op je lijsten.' : k === now ? 'Je hebt vandaag nog niets ingevuld.' : 'Niets ingevuld. Dat mag.'}</p>`}
      <div class="end"><button class="${has(k) ? '' : 'go'}" data-act="fill" data-k="${k}">${has(k) ? 'Aanvullen of wijzigen' : k === now ? 'Vandaag invullen' : 'Alsnog invullen'}</button></div>
      ${good.length ? `<h2>Goede momenten</h2><div class="rail" tabindex="0" role="group" aria-label="Goede momenten">${good.map((x, i) => pic(S.day ? ['day', 'mint', 'rose'][i % 3] : 'night', ['hiker', 'hut', 'tent'][i % 3], '',
        `<div class="cap"><span>${up(name(x))}</span><b class="serif">${esc(S.days[x].good)}</b>${S.days[x].trait ? `<span>Eigenschap: ${esc(S.days[x].trait)}</span>` : ''}</div>`)).join('')}</div>` : ''}`;
  },

  instellingen: () => `<h1>Instellingen</h1><h2>Avondmelding</h2>
    ${{
      aan: '<p>Meldingen staan aan op dit apparaat.</p><div class="end"><button data-act="pushTest">Stuur een testmelding</button><button class="quiet" data-act="pushOff">Zet uit</button></div>',
      uit: '<p>Meldingen staan uit op dit apparaat.</p><div class="end"><button class="go" data-act="pushOn">Meldingen aanzetten</button></div>',
      geweigerd: '<p>Meldingen zijn geblokkeerd. Zet ze aan in de instellingen van je iPhone, bij Berichtgeving en dan Steps.</p>',
      homescreen: '<p>Zet Steps eerst op je homescreen. Tik in Safari op Deel en dan op Zet op beginscherm. Open Steps daarna vanaf je homescreen.</p>',
      'kan niet': '<p>Deze browser ondersteunt geen meldingen.</p>',
    }[S.push]}
    <label>Hoe laat?<input id="time" type="time" required value="${esc(S.reminder)}"></label>
    <h2>Je teksten</h2><p>Bewaar een eigen kopie van alles wat je hebt geschreven.</p><div class="end"><button data-act="download">Download al je teksten</button></div>
    <h2>Dit apparaat</h2><div class="end"><button data-act="logout">Uitloggen</button></div>
    ${S.error ? `<p class="error" role="alert">${esc(S.error)}</p>` : ''}`,
};

// ---------- Tekenen ----------
const icons = {
  avond: '<path d="M20 14A8.5 8.5 0 0 1 10 4a8.5 8.5 0 1 0 10 10Z"/>',
  ochtend: '<circle cx="12" cy="12" r="4.5"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.4 1.4M17.6 17.6L19 19M5 19l1.4-1.4M17.6 6.4L19 5"/>',
  lijsten: '<path d="M9 6h12M9 12h12M9 18h12M3.5 6h.01M3.5 12h.01M3.5 18h.01"/>',
  kalender: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>',
};
const tabs = [['avond', 'Avond'], ['ochtend', 'Ochtend'], ['lijsten', 'Lijsten'], ['kalender', 'Kalender']];
const flow = ['leeg', 'sorteren', 'dagboek', 'stap'];
const noNav = [...flow, 'laden', 'offline', 'inloggen'];

function draw(fresh) {
  if (S.view === 'ochtend') S.day = true;
  else if (S.view === 'avond' || S.view === 'klaar' || noNav.includes(S.view)) S.day = false;
  document.documentElement.classList.toggle('day', S.day);
  document.querySelector('meta[name=theme-color]').content = S.day ? '#ffffff' : '#1c1b41';
  $('nav').hidden = noNav.includes(S.view);
  $('main').className = $('nav').hidden ? 'step' : '';
  const rail = !fresh && document.querySelector('.rail')?.scrollLeft;
  $('main').innerHTML = views[S.view]();
  if (rail) document.querySelector('.rail')?.scrollTo(rail, 0);
  $('nav').innerHTML = tabs.map(([v, t]) => `<button data-go="${v}" ${S.view === v || (v === 'avond' && S.view === 'klaar') ? 'aria-current="page"' : ''}><svg viewBox="0 0 24 24" aria-hidden="true">${icons[v]}</svg>${t}</button>`).join('');
  if (fresh) { $('main').scrollTop = 0; $('main').focus({ preventScroll: true }); }
  keepDraft();
}
const go = view => { S.view = view; S.error = ''; draw(true); };

// Een iPhone kan de app op elk moment afsluiten, dus waar je was blijft bewaard
const keepDraft = () => {
  if (S.view === 'laden' || S.view === 'offline' || S.view === 'inloggen') return;
  local.write('steps-draft', flow.includes(S.view) ? { on: today(), view: S.view, date: S.date, dump: S.dump, draft: S.draft, lines: S.lines } : null);
};

// ---------- Acties ----------
const tryPush = async fn => { try { await fn(); } catch (err) { S.error = err.status ? err.message : 'Dat lukte niet. Controleer je verbinding.'; } S.push = await push.pushState(); draw(); };
const acts = {
  retry: start,
  fill(d) { S.date = d.k; S.dump = S.draft = ''; S.lines = []; go('leeg'); },
  sort() {
    const old = S.lines;
    S.lines = S.dump.split('\n').flatMap(t => t.trim().match(/.{1,2000}/gsu) ?? []).slice(0, 300).map(t => old.find(o => o.t === t) ?? { t });
    go(S.lines.length ? 'sorteren' : 'dagboek');
  },
  put(d) { const l = S.lines[d.i]; l.k = l.k === d.k ? null : d.k; draw(); },
  sorted() {
    for (const l of S.lines.filter(l => l.k).reverse()) addItem(l.k, l.t);
    change(S.date, d => { d.dumped = true; d.loose.push(...S.lines.filter(l => !l.k).map(l => l.t)); });
    S.lines = []; S.dump = '';
    go('dagboek');
  },
  diary() {
    if (S.date === today()) return go('stap');
    S.sel = S.date; S.month = S.date.slice(0, 7);
    go('kalender');
  },
  pick(d) { addStep(d.t); draw(); },
  drop(d) { change(S.date, x => x.steps.splice(d.i, 1)); draw(); },
  finish() { addStep(S.draft); S.draft = ''; go('klaar'); },
  nostep() { if (day(S.date).steps.length) change(S.date, d => { d.steps = []; }); S.draft = ''; go('klaar'); },
  did(d) { change(plus(today(), -1), x => { x.steps[d.i].d = !x.steps[d.i].d; }); draw(); },
  tab(d) { S.list = d.k; draw(); },
  tick(d) { const x = S.items.find(x => x.id === d.i); x.done = !x.done; saveItem(x); draw(); },
  clean() {
    for (const x of inList(S.list).filter(x => x.done)) save(`/items/${x.id}`, null);
    S.items = S.items.filter(x => x.list !== S.list || !x.done);
    draw();
  },
  day(d) { S.sel = d.k; draw(); $('main').querySelector(`[data-k="${d.k}"]`).focus({ preventScroll: true }); },
  month(d) { const [y, m] = S.month.split('-').map(Number); S.month = key(new Date(y, m - 1 + Number(d.n), 1)).slice(0, 7); draw(); $('main').querySelector(`[data-n="${d.n}"]`).focus(); },
  pushOn: () => tryPush(() => push.turnOn(S.pushKey)),
  pushOff: () => tryPush(push.turnOff),
  pushTest: () => tryPush(async () => { const { sent } = await (await api('POST', '/push/test')).json(); S.error = sent ? '' : 'De testmelding kon niet worden verstuurd.'; }),
  async download() {
    try {
      const file = new File([await (await api('GET', '/export')).blob()], `steps-${today()}.txt`, { type: 'text/plain' });
      // Op een iPhone opent dit het deelmenu, met Bewaar in Bestanden
      if (push.isIos && navigator.canShare?.({ files: [file] })) return await navigator.share({ files: [file] });
      const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(file), download: file.name });
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 60_000);
    } catch (err) {
      if (err.name === 'AbortError') return;
      S.error = 'Downloaden lukte niet. Probeer het nog een keer.'; draw();
    }
  },
  async logout() {
    await flush();
    if (isPending()) { S.error = 'Nog niet alles is opgeslagen. Log uit zodra je weer verbinding hebt.'; return draw(); }
    try { await push.turnOff().catch(() => {}); await api('POST', '/logout'); } catch { S.error = 'Uitloggen lukte niet. Controleer je verbinding.'; return draw(); }
    local.clear(); location.reload();
  },
};

document.addEventListener('click', e => {
  const { go: to, act } = e.target.closest('button')?.dataset ?? {};
  if (to) go(to);
  else if (act) acts[act](e.target.closest('button').dataset);
});
document.addEventListener('input', e => {
  const { id, value } = e.target;
  if (id === 'dump' || id === 'draft') { S[id] = value; keepDraft(); }
  if (id === 'good' || id === 'trait') change(S.date, d => { d[id] = value; }, 800);
});
document.addEventListener('change', e => {
  if (e.target.id === 'time' && e.target.value) { S.reminder = e.target.value.slice(0, 5); save('/reminder', { time: S.reminder }); }
});
document.addEventListener('submit', async e => {
  e.preventDefault();
  if (e.target.id === 'addstep') { addStep(S.draft); S.draft = ''; draw(); $('draft').focus(); }
  if (e.target.id === 'add') { const t = $('new').value.trim(); if (t) { addItem(S.list, t); draw(); $('new').focus(); } }
  if (e.target.id === 'login') {
    try { await api('POST', '/login', { password: $('password').value }); S.error = ''; } catch (err) { S.error = err.status ? err.message : 'Geen verbinding. Probeer het opnieuw.'; return draw(); }
    await start();
    flush();
  }
});

// ---------- Starten en bijwerken ----------
const adopt = ({ days, items, reminder, pushKey }) => Object.assign(S, { days, items, reminder, pushKey });

async function start() {
  const saved = cached();
  let ok = true;
  try { adopt(await load()); } catch (err) {
    if (err.status === 401) { S.view = 'inloggen'; return draw(true); }
    if (!saved) { S.view = 'offline'; return draw(true); }
    adopt(saved); ok = false;
  }
  S.push = await push.pushState().catch(() => 'kan niet');
  const draft = local.read('steps-draft', null);
  if (draft?.on === today() && flow.includes(draft.view)) { const { on, ...rest } = draft; Object.assign(S, rest); }
  else S.view = location.hash === '#avond' || !isMorning() ? 'avond' : 'ochtend';
  history.replaceState(null, '', '/');
  draw(true);
  $('status').textContent = ok ? '' : 'Geen verbinding. Je ziet de laatst bewaarde versie.';
  if (ok) push.refresh().catch(() => {});
}

listen(text => { $('status').textContent = text; }, () => { if (S.view !== 'inloggen') { S.error = 'Log opnieuw in. Wat je schreef, staat nog op dit apparaat.'; S.view = 'inloggen'; draw(true); } });

document.addEventListener('visibilitychange', async () => {
  if (document.visibilityState === 'hidden') { if (isPending()) flush(true); return; }
  if (['laden', 'inloggen', 'offline'].includes(S.view)) return;
  await flush();
  if (S.opened !== today() && !flow.includes(S.view)) { reset(); S.view = isMorning() ? 'ochtend' : 'avond'; draw(true); }
  if (isPending() || flow.includes(S.view)) return;
  try {
    const state = await load();
    if (isPending() || flow.includes(S.view) || document.activeElement?.matches('input,textarea')) return;
    adopt(state); $('status').textContent = ''; draw();
  } catch { /* de vorige gegevens blijven staan */ }
});
addEventListener('online', () => flush());

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('/sw.js');
  navigator.serviceWorker.addEventListener('message', e => { if (e.data === 'avond' && !flow.includes(S.view) && S.view !== 'inloggen') go('avond'); });
}
draw();
start().then(() => { if (isPending() && S.view !== 'inloggen') flush(); });
