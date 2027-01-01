/* Makes the static samples clickable. Nothing is saved: a reload resets the page. */
(() => {
const P = document.currentScript.dataset.p;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
function el(tag, props = {}, ...kids) {
  const e = document.createElement(tag);
  Object.assign(e, props);
  e.append(...kids);
  return e;
}
const btn = (text, fn, cls = '') => el('button', { type: 'button', textContent: text, onclick: fn, className: cls });
const bar = (...kids) => el('div', { className: 'x-bar' }, ...kids);
const say = (cls = '') => { const p = el('p', { className: 'x-say ' + cls }); p.setAttribute('aria-live', 'polite'); return p; };
const h2 = text => $$('h2').find(h => h.textContent.startsWith(text));
const money = n => '$' + Math.round(n).toLocaleString('en-US');
const num = s => Number(String(s).replace(/[^0-9.]/g, ''));
function tabs(names, fn) {
  const row = bar();
  row.className += ' x-tabs';
  names.forEach(n => row.append(btn(n, () => pick(n))));
  function pick(n) { $$('button', row).forEach(b => b.setAttribute('aria-pressed', b.textContent === n)); fn(n); }
  queueMicrotask(() => pick(names[0]));
  return row;
}
document.head.append(el('style', { textContent: `
.x-bar{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:12px 0}
button[aria-pressed=true]{box-shadow:inset 0 0 0 2px currentColor}
button:focus-visible,input:focus-visible,select:focus-visible{outline:2px solid currentColor;outline-offset:2px}
.x-say{margin:8px 0;font-weight:600;min-height:1.5em}
.x-small{font-size:13px!important;padding:4px 12px!important;margin-top:8px}
.x-tick{display:flex;gap:10px;align-items:flex-start;cursor:pointer}
.x-tick input{width:18px;height:18px;flex:none;margin-top:2px}
.x-tick input:checked+span{text-decoration:line-through;opacity:.6}
ol.x-list,ul.x-list{list-style:none;padding-left:0}
progress{width:100%;height:10px;accent-color:currentColor}
.x-field{font:15px system-ui;padding:7px 10px;border-radius:8px;border:1px solid currentColor;background:#fff;color:#1c1c1c;min-width:0;max-width:100%}
.x-hide{display:none!important}
.x-dim{opacity:.25}
.x-run{outline:3px solid currentColor;outline-offset:3px}
.x-off{opacity:.35}
.x-note{display:block;margin-top:6px;font-weight:700}
.x-click{cursor:pointer}
@media(max-width:600px){.x-tabs{flex-wrap:nowrap;overflow-x:auto;overscroll-behavior-x:contain;-webkit-overflow-scrolling:touch;scrollbar-width:none;padding:3px}
.x-tabs::-webkit-scrollbar{display:none}.x-tabs button{flex:none;white-space:nowrap}}` }));

/* turn list items into tick boxes, with a progress line */
function ticks(lists, label, host) {
  const boxes = [];
  lists.forEach(list => {
    list.classList.add('x-list');
    $$(':scope > li', list).forEach(li => {
      const c = el('input', { type: 'checkbox' }), t = el('span', {}, ...li.childNodes);
      li.append(el('label', { className: 'x-tick' }, c, t));
      boxes.push(c);
    });
  });
  progress(boxes, label, host || lists[0]);
  return boxes;
}
function progress(boxes, label, before) {
  const meter = el('progress', { max: boxes.length, value: 0 }), text = say();
  meter.setAttribute('aria-label', label);
  const update = () => {
    const n = boxes.filter(b => b.checked).length;
    meter.value = n;
    text.textContent = n === boxes.length ? '✓ All ' + n + ' ' + label + ' complete' : n + ' of ' + boxes.length + ' ' + label + ' complete';
  };
  boxes.forEach(b => b.addEventListener('change', update));
  before.before(meter, bar(text, btn('Reset', () => { boxes.forEach(b => b.checked = false); update(); }, 'x-small')));
  update();
}

/* workflow automations: run a test through the steps */
const AUTO = {
  'auto-inbox': [['Urgent client email', ['New email found from a key contact', 'Contains "urgent": continue', 'Labeled Priority', 'Task created, due today', 'Assistant alerted']],
                 ['Routine newsletter', ['New email found', 'No urgent words: stopped here. Nothing else runs.'], true]],
  'auto-leads': [['New inquiry', ['Form response received', 'New contact created', 'Checklist and welcome sent', 'Row logged with follow-up status']],
                 ['Same email again', ['Form response received', 'Existing contact updated, no duplicate', 'Checklist sent again', 'Row logged']]],
  'auto-invoice': [['Email with invoice', ['Attachment found', 'Filed in the Invoices folder', 'Sender, date and link added', 'Review task created']],
                   ['Email without attachment', ['No attachment: the workflow does not start.'], true]],
  'auto-reminders': [['Overdue invoice', ['Invoice is overdue', 'Unpaid and undisputed: continue', 'Reminder drafted for review', 'Follow-up logged']],
                     ['Disputed invoice', ['Invoice is overdue', 'Disputed: skipped. A person handles it.'], true]],
};
if (AUTO[P]) {
  const steps = $$('ol.flow > li'), out = say();
  let timers = [];
  const run = ([, results, stops]) => {
    timers.forEach(clearTimeout); timers = [];
    steps.forEach(s => { s.classList.remove('x-run', 'x-off'); $('.x-note', s)?.remove(); });
    out.textContent = 'Running…';
    results.forEach((r, i) => timers.push(setTimeout(() => {
      steps.forEach(s => s.classList.remove('x-run'));
      steps[i].classList.add('x-run');
      steps[i].append(el('span', { className: 'x-note', textContent: (stops && i === results.length - 1 ? '✕ ' : '✓ ') + r }));
      if (i === results.length - 1) {
        steps.slice(i + 1).forEach(s => s.classList.add('x-off'));
        out.textContent = stops ? 'Test finished: the filter did its job.' : 'Test finished: every step ran.';
      }
    }, 200 + i * 650)));
  };
  const pickTest = el('select', { className: 'x-field', autocomplete: 'off' }, el('option', { textContent: 'Select', value: '' }), ...AUTO[P].map((s, i) => el('option', { textContent: s[0], value: i })));
  pickTest.onchange = () => { if (pickTest.value !== '') run(AUTO[P][pickTest.value]); };
  pickTest.onpointerdown = () => { pickTest.selectedIndex = 0; };   // so the same test can be run again
  h2('Workflow').after(el('label', { className: 'x-bar' }, el('b', { textContent: 'Run a test:' }), pickTest), out);
  const list = h2('Test Before').nextElementSibling;
  ticks([list], 'checks');
}

/* SOPs: work through the procedure */
if (P.startsWith('sop-')) {
  ticks([h2('Steps').nextElementSibling], 'steps');
  ticks([h2('Quality Checks').nextElementSibling], 'quality checks');
}

if (P === 're-listing') progress($$('input[type=checkbox]'), 'items', $('h2'));

if (P === 'exec-inbox') {
  const mail = [['Lawyer: contract clause needs sign-off', 0], ['Podcast host: would you speak in March?', 1], ['Vendor: updated invoice attached', 2], ['Weekly industry digest', 3]];
  const lanes = $$('.g .l'), names = lanes.map(l => $('h2', l).textContent), text = el('b'), out = say();
  let i = 0;
  const show = () => { text.textContent = i < mail.length ? 'New email: ' + mail[i][0] : 'Inbox sorted. Nothing left without a next step.'; };
  const choose = n => {
    if (i >= mail.length) return;
    const [m, right] = mail[i];
    $('ul', lanes[right]).append(el('li', { textContent: m }));
    out.textContent = (n === right ? '✓ Yes. ' : 'Suggested lane instead: ') + names[right] + '.';
    i++; show();
  };
  lanes[0].parentNode.before(el('p', {}, text), el('div', { className: 'x-bar x-tabs' }, ...names.map((n, k) => btn(n, () => choose(k)))), out);
  show();
}

if (P === 'exec-calendar') {
  const items = $$('.w .e'), out = say();
  out.textContent = 'Tap any block to see how it is protected.';
  items.forEach(e => {
    e.tabIndex = 0; e.setAttribute('role', 'button'); e.classList.add('x-click');
    const open = () => {
      const day = $('b', e.parentNode).textContent;
      out.textContent = day + ' · ' + e.textContent + (e.classList.contains('f') ? ': held for deep work, no meetings booked over it.' : ': needs a purpose and agenda, with a 15-minute buffer after.');
    };
    e.onclick = open;
    e.onkeydown = k => { if (k.key === 'Enter' || k.key === ' ') { k.preventDefault(); open(); } };
  });
  $('.w').before(tabs(['All', 'Focus Time', 'Meetings'], n => items.forEach(e => e.classList.toggle('x-dim', n !== 'All' && (n === 'Focus Time') !== e.classList.contains('f')))));
  $('.w').after(out);
}

if (P === 'exec-travel') {
  const rows = $$('table tr').slice(1);
  h2('Schedule').after(tabs(['All Days', 'Mon', 'Tue', 'Wed'], n => rows.forEach(r => r.classList.toggle('x-hide', n !== 'All Days' && r.cells[0].textContent !== n))));
  ticks([h2('Checklist').nextElementSibling], 'items');
}

if (P === 'exec-brief') {
  ticks([h2('Talking Points').nextElementSibling], 'talking points');
  const note = el('p');
  const out = el('div', { className: 'd x-hide' }, el('h2', { textContent: 'Follow-Up Draft' }), note);
  const set = t => { note.textContent = t; out.classList.remove('x-hide'); };
  $('.d').append(bar(
    btn('Approve Pilot', () => set('Hi Jamie, we are happy to go ahead with a three-month pilot. Could you confirm the start date, and Sam the payment terms?')),
    btn('Revise Scope', () => set('Hi Jamie, before we commit, could we narrow the scope to fit our current capacity? Happy to walk through it this week.'))));
  $('.d').after(out);
}

if (P === 'exec-report') {
  const rows = $$('table tr').slice(1);
  h2('Status').after(tabs(['All', 'On track', 'Watch', 'At risk'], n => rows.forEach(r => r.classList.toggle('x-hide', n !== 'All' && !r.cells[1].textContent.includes(n)))));
  const list = h2('Decisions Needed').nextElementSibling, open = $$('.k b')[1];
  $$('li', list).forEach(li => {
    const b = btn('Approve', () => {
      const done = li.classList.toggle('x-off');
      b.textContent = done ? '✓ Approved (undo)' : 'Approve';
      open.textContent = $$('li:not(.x-off)', list).length;
    }, 'x-small');
    li.append(' ', b);
  });
}

if (P === 'exec-actions') {
  const cols = $$('.col'), label = ['Move to Waiting', 'Mark Done', 'Reopen'];
  const where = c => cols.indexOf(c.parentNode);
  const wire = card => {
    const b = btn('', () => { cols[(where(card) + 1) % 3].append(card); b.textContent = label[where(card)]; }, 'x-small');
    b.textContent = label[where(card)];
    card.append(el('br'), b);
  };
  $$('.col .c').forEach(wire);
  const input = el('input', { className: 'x-field', placeholder: 'New action item', maxLength: 60 });
  input.setAttribute('aria-label', 'New action item');
  const form = el('form', { className: 'x-bar' }, input, el('button', { textContent: 'Add to To Do' }));
  form.onsubmit = e => {
    e.preventDefault();
    if (!input.value.trim()) return;
    const card = el('div', { className: 'c' }, el('b', { textContent: input.value.trim() }), el('br'), el('small', { textContent: 'Owner and date to be set' }));
    cols[0].append(card); wire(card); input.value = '';
  };
  $('.g').before(form);
}

if (P === 'exec-comms') {
  const paras = $$('.m p:last-of-type'), original = paras.map(p => p.textContent);
  const input = el('input', { className: 'x-field', placeholder: 'Client name', maxLength: 30 });
  input.setAttribute('aria-label', 'Client name');
  input.oninput = () => {
    const name = input.value.trim();
    paras.forEach((p, i) => {
      let t = original[i];
      if (name) t = /^Hi Jamie/.test(t) ? t.replace('Jamie', () => name) : 'Hi ' + name + ', ' + t;
      p.textContent = t;
    });
  };
  $('.m').before(el('label', { className: 'x-bar' }, 'Personalize for:', input));
  $$('.m').forEach((m, i) => {
    const b = btn('Copy Reply', () => {
      const done = ok => { b.textContent = ok ? '✓ Copied' : 'Select the text to copy'; setTimeout(() => b.textContent = 'Copy Reply', 1800); };
      navigator.clipboard ? navigator.clipboard.writeText(paras[i].textContent).then(() => done(true), () => done(false)) : done(false);
    }, 'x-small');
    m.append(b);
  });
}

if (P === 'exec-project') {
  const out = say();
  out.textContent = 'Tap a bar to see its timing.';
  $$('.gantt > div[title]').forEach(r => {
    r.classList.add('x-click'); r.tabIndex = 0; r.setAttribute('role', 'button');
    const open = () => { $$('.gantt > div').forEach(o => o.classList.toggle('x-dim', o !== r && o.title !== '')); out.textContent = r.title; };
    r.onclick = open;
    r.onkeydown = k => { if (k.key === 'Enter' || k.key === ' ') { k.preventDefault(); open(); } };
  });
  $('.gantt').after(out);
  const rows = $$('table tr').slice(1);
  h2('Risk Log').after(tabs(['All Risks', 'High', 'Medium'], n => rows.forEach(r => r.classList.toggle('x-hide', n !== 'All Risks' && !r.cells[1].textContent.includes(n)))));
}

if (P === 'cal-reset') {
  const before = $('h2.bad'), after = $('h2.good');
  before.before(tabs(['Show Before', 'Show After', 'Compare Both'], n => {
    [before, before.nextElementSibling].forEach(e => e.classList.toggle('x-hide', n === 'Show After'));
    [after, after.nextElementSibling].forEach(e => e.classList.toggle('x-hide', n === 'Show Before'));
  }));
}

if (P === 'cal-requests') {
  const alt = [
    ['Thank you. This week is full, so could we look at early next week instead?', 'I can’t make a call work right now, but send me the key points and I will reply in writing.'],
    ['Sure, a 30-minute slot on Friday works. Please share a short agenda first.', 'Thank you for thinking of us. We are not looking at new tools, so we will pass.'],
    ['Happy to. I have 15 minutes tomorrow morning if it is blocking you.', 'Let’s fold this into Friday’s weekly review.']];
  $$('.c').forEach((c, i) => {
    const tag = $('span', c), reply = $('.r', c), start = [tag.textContent, reply.textContent];
    const kinds = i === 0 ? [start, ['◷ Later', alt[0][0]], ['✕ Reply in writing', alt[0][1]]]
      : i === 1 ? [['✓ Accept', alt[1][0]], start, ['✕ Decline', alt[1][1]]]
      : [['✓ Accept', alt[2][0]], ['◷ Later', alt[2][1]], start];
    const row = bar(...['Accept', 'Later', 'Decline'].map((n, k) => btn(n, () => {
      tag.textContent = kinds[k][0]; reply.textContent = kinds[k][1];
      $$('button', row).forEach((b, j) => b.setAttribute('aria-pressed', j === k));
    }, 'x-small')));
    c.append(row);
    $$('button', row).forEach((b, k) => b.setAttribute('aria-pressed', kinds[k][0] === start[0]));
  });
}

if (P === 'cal-audit') {
  const rows = $$('.t'), sliders = [], out = say(), hero = $('.hero b');
  const update = () => {
    const v = sliders.map(s => Number(s.value)), max = Math.max(...v, 1), total = v.reduce((a, b) => a + b, 0);
    rows.forEach((r, i) => { $('b', r).textContent = v[i] + ' h'; $('i', r).style.width = v[i] / max * 100 + '%'; });
    hero.textContent = v[0] + ' h';
    out.textContent = 'Week total: ' + total + ' h' + (total > 40 ? ' (over a 40-hour week)' : '');
  };
  rows.forEach(r => {
    const s = el('input', { type: 'range', min: 0, max: 30, value: num($('b', r).textContent), oninput: update });
    s.style.width = '100%'; s.setAttribute('aria-label', $('span', r).textContent + ' hours');
    r.append(s); sliders.push(s);
  });
  const set = v => { sliders.forEach((s, i) => s.value = v[i]); update(); };
  rows[0].before(el('p', { textContent: 'Drag the sliders to try your own week.' }));
  rows.at(-1).after(out, bar(btn('Apply Recommendations', () => set([15, 9, 13, 3])), btn('Reset', () => set([21, 9, 7, 3]))));
  update();
}

if (P === 're-pipeline') {
  const stages = $$('section');
  const count = () => stages.forEach(s => $('h2 span', s).textContent = s.querySelectorAll(':scope > div').length);
  const next = ['Send three matching homes', 'Confirm the showing time', 'Track inspection date', ''];
  const wire = card => {
    const b = btn('Move Forward →', () => {
      const i = stages.indexOf(card.parentNode);
      if (i < 3) { stages[i + 1].append(card); $('small', card).textContent = next[i]; count(); }
      if (stages.indexOf(card.parentNode) === 3) b.remove();
    }, 'x-small');
    if (stages.indexOf(card.parentNode) < 3) card.append(el('br'), b);
  };
  $$('section > div').forEach(wire);
  let n = 0;
  stages[0].before(bar(btn('+ New Lead', () => {
    const card = el('div', {}, el('b', { textContent: 'New Lead ' + ++n }), el('small', { textContent: 'Reply within 15 minutes' }));
    stages[0].append(card); wire(card); count();
  })));
}

if (P === 're-timeline') {
  const items = $$('ol > li'), dates = [];
  items.forEach(li => {
    const day = num($('b', li).textContent), d = el('span', { className: 'x-note' });
    const b = btn('Mark Done', () => {
      const done = li.classList.toggle('x-off');
      b.textContent = done ? '✓ Done (undo)' : 'Mark Done';
    }, 'x-small');
    li.append(d, b); dates.push([d, day]);
  });
  const input = el('input', { type: 'date', className: 'x-field' });
  input.oninput = () => {
    dates.forEach(([d, day]) => {
      if (!input.value) { d.textContent = ''; return; }
      const t = new Date(input.value + 'T00:00:00');
      t.setDate(t.getDate() + day);
      d.textContent = t.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
    });
  };
  $('ol').before(el('label', { className: 'x-bar' }, 'Offer accepted on:', input));
}

if (P === 're-cma') {
  const bars = $$('.bar'), price = $('.price b'), start = price.textContent, boxes = [];
  const ppsf = $$('table tr').slice(1).map(r => num(r.cells[1].textContent));
  const update = () => {
    const used = ppsf.filter((_, i) => boxes[i].checked);
    bars.forEach((b, i) => b.classList.toggle('x-off', !boxes[i].checked));
    if (used.length === ppsf.length) price.textContent = start;
    else if (!used.length) price.textContent = 'Select a comp';
    else {
      const mid = used.reduce((a, b) => a + b, 0) / used.length * 1600 / 1000;
      price.textContent = '$' + Math.round(mid - 8) + 'K – $' + Math.round(mid + 8) + 'K';
    }
  };
  bars.forEach(b => {
    const c = el('input', { type: 'checkbox', checked: true, onchange: update });
    boxes.push(c);
    b.append(el('label', { className: 'x-bar' }, c, 'Include in range'));
  });
  bars[0].before(el('p', { textContent: 'Untick a comp to see the range change.' }));
}

if (P === 'fin-invoice') {
  const rows = $$('table tr').slice(1), total = $('.due'), lines = [], paid = say();
  const update = () => {
    let sum = 0;
    lines.forEach(([input, rate, cell]) => { const a = Math.max(0, Number(input.value) || 0) * rate; cell.textContent = money(a); sum += a; });
    total.textContent = 'Total due: ' + money(sum);
  };
  rows.forEach(r => {
    const [qty, rate] = r.cells[1].textContent.split('×'), unit = qty.includes('h') ? ' h' : '';
    const input = el('input', { type: 'number', min: 0, max: 999, value: num(qty), className: 'x-field', oninput: update });
    input.style.width = '72px'; input.setAttribute('aria-label', r.cells[0].textContent + ' quantity');
    r.cells[1].textContent = '';
    r.cells[1].append(input, unit + ' × ' + rate.trim());
    lines.push([input, num(rate), r.cells[2]]);
  });
  const b = btn('Mark as Paid', () => {
    const on = b.getAttribute('aria-pressed') !== 'true';
    b.setAttribute('aria-pressed', on);
    paid.textContent = on ? '✓ Paid in full. Receipt ready to send.' : '';
  });
  total.after(bar(b), paid);
}

if (P === 'fin-expenses') {
  const table = $('table'), heading = $$('p').find(p => p.textContent.includes('Total $')), bars = $$('.b');
  const cats = bars.map(b => $('span', b).textContent);
  let filter = 'All';
  const update = () => {
    const rows = $$('tr', table).slice(1), sums = cats.map(c => rows.filter(r => r.cells[2].textContent === c).reduce((a, r) => a + num(r.cells[3].textContent), 0));
    const max = Math.max(...sums, 1);
    bars.forEach((b, i) => { $('b', b).textContent = money(sums[i]); $('i', b).style.width = sums[i] / max * 100 + '%'; });
    heading.textContent = 'December 2026 · Total ' + money(sums.reduce((a, b) => a + b, 0));
    rows.forEach(r => r.classList.toggle('x-hide', filter !== 'All' && r.cells[2].textContent !== filter));
  };
  const item = el('input', { className: 'x-field', placeholder: 'Item', maxLength: 30, required: true });
  const cat = el('select', { className: 'x-field' }, ...cats.map(c => el('option', { textContent: c })));
  const amount = el('input', { className: 'x-field', type: 'number', min: 1, max: 100000, placeholder: 'Amount', required: true });
  item.setAttribute('aria-label', 'Item'); cat.setAttribute('aria-label', 'Category'); amount.setAttribute('aria-label', 'Amount'); amount.style.width = '110px';
  const form = el('form', { className: 'x-bar' }, item, cat, amount, el('button', { textContent: 'Add Expense' }));
  form.onsubmit = e => {
    e.preventDefault();
    const row = (table.tBodies[0] || table).insertRow();
    ['New', item.value, cat.value, money(amount.value)].forEach(v => row.insertCell().textContent = v);
    form.reset(); update();
  };
  h2('Entries').after(form, tabs(['All', ...cats], n => { filter = n; update(); }));
}

if (P === 'fin-receivable') {
  const cards = $$('.c'), head = $$('p').find(p => p.textContent.includes('Outstanding'));
  const update = () => {
    const open = cards.filter(c => !c.classList.contains('x-off'));
    const sum = list => list.reduce((a, c) => a + num($('div span', c).textContent), 0);
    head.textContent = 'As of 26 Dec 2026 · Outstanding ' + money(sum(open)) + ' · Overdue ' + money(sum(open.filter(c => c.textContent.includes('overdue'))));
  };
  cards.forEach(c => {
    const id = $('div b', c).textContent, amt = $('div span', c).textContent, out = el('p'), overdue = c.textContent.includes('overdue');
    const paid = btn('Mark Paid', () => {
      const on = c.classList.toggle('x-off');
      paid.textContent = on ? '✓ Paid (undo)' : 'Mark Paid'; out.textContent = ''; update();
    }, 'x-small');
    const draft = btn('Draft Reminder', () => {
      out.textContent = 'Hi, a friendly reminder that ' + id + ' for ' + amt + (overdue ? ' is past due. Could you confirm when we can expect payment?' : ' is coming up soon. Let me know if you need anything from us.');
    }, 'x-small');
    c.append(bar(paid, draft), out);
  });
}

if (P === 'fin-summary') {
  const tiles = $$('.k b'), rows = $$('table')[1].rows, boxes = [], out = say();
  const update = () => {
    const got = boxes.reduce((a, [c, v]) => a + (c.checked ? v : 0), 0);
    out.textContent = got ? 'If ' + money(got) + ' is collected on top of current income: income ' + money(num(tiles[0].textContent) + got) + ', net ' + money(num(tiles[2].textContent) + got) + '.' : 'Tick an invoice to see the effect of collecting it.';
  };
  [...rows].slice(1).forEach(r => {
    const c = el('input', { type: 'checkbox', onchange: update }), v = num(r.cells[1].textContent);
    c.setAttribute('aria-label', 'Collect ' + r.cells[0].textContent);
    r.cells[0].prepend(c, ' ');
    boxes.push([c, v]);
  });
  $$('table')[1].after(out);
  update();
}
})();
