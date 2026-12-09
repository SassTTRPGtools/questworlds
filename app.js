'use strict';
const byId = id => document.getElementById(id);
const form = byId('character');
const fields = [...form.querySelectorAll('[name]')];
const key = 'questworlds-tw-character-v1';
let abilities = [];
const collapsedKeywords = new WeakSet();
let modifiers = [];
let modifierTotal = 0;
let readonly = false;
const abilityList = byId('ability-list');
const mode = byId('mode');
const status = byId('status');

function textValue(value) {
  return typeof value === 'string' ? value : '';
}

function emptyAbility(kind) {
  return {kind, name: '', rating: '', children: []};
}

function readAbilities(entries) {
  if (!Array.isArray(entries)) return [];
  return entries.filter(entry => entry && ['keyword','ability','flaw'].includes(entry.kind)).map(entry => ({
    kind: entry.kind,
    name: textValue(entry.name),
    rating: textValue(entry.rating),
    children: entry.kind === 'keyword' && Array.isArray(entry.children)
      ? entry.children.filter(child => child && typeof child === 'object').map(child => ({
          name: textValue(child.name), bonus: textValue(child.bonus)
        }))
      : []
  }));
}

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function control(label, handler, className) {
  const button = element('button', className, label);
  button.type = 'button';
  button.addEventListener('click', handler);
  return button;
}

function notify(text, kind = 'success') {
  Toastify({text, className: 'notice ' + kind, gravity:'bottom', position:'right',
    duration:3200, close:true, ariaLive:kind === 'error' ? 'assertive' : 'polite'}).showToast();
}

function askConfirmation(text) {
  const dialog = byId('confirmation');
  if (dialog.open) return Promise.resolve(false);
  byId('confirmation-text').textContent = text;
  dialog.returnValue = '';
  return new Promise(resolve => {
    dialog.addEventListener('close', () => resolve(dialog.returnValue === 'confirm'), {once:true});
    dialog.showModal();
  });
}

async function copyAbility(text) {
  try {
    await navigator.clipboard.writeText(text);
    notify('已複製 ' + text);
  } catch {
    const manual = element('input', 'manual-copy');
    manual.value = text;
    manual.readOnly = true;
    manual.setAttribute('aria-label', '請手動複製目標值與能力名稱');
    Toastify({node:manual, className:'notice error', gravity:'bottom', position:'right',
      duration:-1, close:true}).showToast();
    manual.focus();
    manual.select();
  }
}

function addEditor(row, label, value, update, className) {
  const input = element('input', className);
  input.setAttribute('aria-label', label);
  input.placeholder = label;
  input.value = value;
  input.addEventListener('input', () => { update(input.value); save(); });
  row.append(input);
  return input;
}

function focusListEntry(list, input) {
  input.focus({preventScroll:true});
  const bounds = list.getBoundingClientRect();
  const field = input.getBoundingClientRect();
  const padding = 6;
  if (field.bottom + padding > bounds.bottom) {
    list.scrollTop += field.bottom + padding - bounds.bottom;
  } else if (field.top - padding < bounds.top) {
    list.scrollTop += field.top - padding - bounds.top;
  }
}

function addAbilityRow(container, entry, parent) {
  const row = element('div', parent ? 'ability-row breakout' : 'ability-row');
  const flaw = entry.kind === 'flaw';
  const nameLabel = parent ? '衍生詞' : {keyword:'關鍵詞', ability:'獨立詞', flaw:'缺陷'}[entry.kind];
  const target = () => flaw ? abilityTarget(entry, null) : adjustedTarget(abilityTarget(entry, parent), modifierTotal);
  if (readonly) {
    const title = entry.name.trim();
    const rating = target();
    const copy = control('', () => copyAbility(rating + '#' + title), 'ability-copy');
    copy.disabled = !title || !rating;
    if (!copy.disabled) copy.setAttribute('aria-label', '複製 ' + rating + '#' + title);
    copy.textContent = title || nameLabel;
    const rawRating = parent ? entry.bonus : entry.rating;
    row.append(copy, element('span', 'rating-cell', flaw ? '' : rawRating), element('strong', 'rating-preview', rating));
  } else {
    const property = parent ? 'bonus' : 'rating';
    const preview = element('output', 'rating-preview', target());
    addEditor(row, nameLabel, entry.name, value => { entry.name = value; }, 'ability-name');
    if (flaw) row.append(element('span'));
    const rating = addEditor(row, flaw ? '缺陷最終 TN' : parent ? '+加值' : '評值', entry[property], value => {
      entry[property] = value;
      refresh();
      if (!parent && !flaw) container.querySelectorAll('.breakout').forEach(child => child.dispatchEvent(new Event('ratingchange')));
    }, 'rating-input');
    if (flaw) rating.placeholder = 'TN';
    function refresh() {
      const valid = !rating.value.trim() || (parent ? parseBonus(rating.value) !== null : parseRating(rating.value) !== null);
      rating.setAttribute('aria-invalid', String(!valid));
      preview.textContent = target();
    }
    rating.addEventListener('blur', () => {
      const value = parent ? parseBonus(rating.value) : parseRating(rating.value);
      if (value === null) return;
      entry[property] = parent ? '+' + value : formatRating(value);
      rating.value = entry[property];
      save();
    });
    row.addEventListener('ratingchange', refresh);
    const remove = control('×', async () => {
      if ((entry.name.trim() || entry[property].trim() || entry.children?.length) &&
          !(await askConfirmation('移除這項' + nameLabel + '？'))) return;
      const list = parent ? parent.children : abilities;
      list.splice(list.indexOf(entry), 1);
      renderAbilities();
      save();
    }, 'remove-ability');
    remove.setAttribute('aria-label', '移除' + nameLabel);
    if (!flaw) row.append(preview);
    row.append(remove);
    rating.setAttribute('aria-describedby', 'rating-help');
    const value = entry[property].trim();
    rating.setAttribute('aria-invalid', String(!!value && (parent ? parseBonus(value) : parseRating(value)) === null));
  }
  container.append(row);
  return row;
}

function renderAbilities(focusEntry) {
  abilityList.replaceChildren();
  const ordered = [...abilities.filter(entry => entry.kind !== 'flaw'), ...abilities.filter(entry => entry.kind === 'flaw')];
  for (const entry of ordered) {
    const group = element('div', 'ability-group ' + entry.kind);
    abilityList.append(group);
    const row = addAbilityRow(group, entry, null);
    if (entry.kind === 'keyword') {
      const children = element('div', 'breakout-list');
      group.append(children);
      for (const child of entry.children) addAbilityRow(children, child, entry);
      if (!readonly) {
        children.append(control('＋ 衍生詞', () => {
          const child = {name:'', bonus:''};
          entry.children.push(child);
          renderAbilities(child);
          save();
        }, 'add-breakout'));
      }
      if (children.childElementCount) {
        const toggle = control('', () => {
          if (collapsedKeywords.has(entry)) collapsedKeywords.delete(entry);
          else collapsedKeywords.add(entry);
          updateDisclosure();
        }, 'keyword-toggle');
        function updateDisclosure() {
          const expanded = !collapsedKeywords.has(entry);
          children.hidden = !expanded;
          toggle.textContent = expanded ? '▾' : '▸';
          toggle.setAttribute('aria-expanded', String(expanded));
          toggle.setAttribute('aria-label', expanded ? '收合衍生詞' : '展開衍生詞');
        }
        row.prepend(toggle);
        updateDisclosure();
      }
    }
    if (entry === focusEntry) focusListEntry(abilityList, row.querySelector('.ability-name'));
    const childIndex = entry.children.indexOf(focusEntry);
    if (childIndex !== -1) {
      focusListEntry(abilityList, group.querySelectorAll('.breakout .ability-name')[childIndex]);
    }
  }
  if (readonly && !abilities.length) {
    abilityList.append(element('p','status','尚無能力或缺陷。'));
  }
}

function addAbility(kind) {
  const entry = emptyAbility(kind);
  abilities.push(entry);
  renderAbilities(entry);
  save();
}

function readModifiers(entries) {
  if (!Array.isArray(entries)) return [];
  return entries.filter(entry => entry && Number.isSafeInteger(entry.value) && entry.value % 5 === 0)
    .map(entry => ({name: textValue(entry.name), value: entry.value, active: entry.active === true}));
}

function signed(value) {
  return value >= 0 ? '+' + value : String(value);
}

function updateModifierTotal() {
  modifierTotal = modifiers.reduce((total, entry) => total + (entry.active ? entry.value : 0), 0);
  byId('effect-total').textContent = '目前修正值 ' + signed(modifierTotal);
}

function renderModifiers() {
  updateModifierTotal();
  const list = byId('effect-list');
  list.replaceChildren();
  for (const entry of modifiers) {
    const row = element('div', 'effect-row');
    const toggle = element('input', 'visually-hidden effect-check');
    toggle.type = 'checkbox';
    toggle.addEventListener('change', () => {
      entry.active = toggle.checked;
      refresh();
      updateModifierTotal();
      renderAbilities();
      save();
    });
    row.addEventListener('click', event => {
      if (!event.target.closest('input, button')) toggle.click();
    });
    row.append(toggle);
    const value = element('output', 'effect-value');
    function refresh() {
      row.classList.toggle('active', entry.active);
      row.classList.toggle('benefit', entry.value > 0);
      row.classList.toggle('consequence', entry.value < 0);
      toggle.checked = entry.active;
      toggle.setAttribute('aria-label', '套用 ' + (entry.name.trim() || '未命名項目') + ' ' + signed(entry.value));
      value.textContent = signed(entry.value);
    }
    if (readonly) {
      row.append(element('span', 'effect-name', entry.name || '未命名項目'), value);
    } else {
      addEditor(row, '增益或後果名稱', entry.name, name => {
        entry.name = name;
        refresh();
      }, 'effect-name');
      function step(amount) {
        const next = entry.value + amount;
        if (!Number.isSafeInteger(next)) return;
        entry.value = next;
        refresh();
        updateModifierTotal();
        renderAbilities();
        save();
      }
      const adjust = element('div', 'effect-adjust');
      const decrease = control('−5', () => step(-5));
      const increase = control('+5', () => step(5));
      decrease.setAttribute('aria-label', '減少 5');
      increase.setAttribute('aria-label', '增加 5');
      adjust.append(decrease, value, increase);
      row.append(adjust, control('移除', async () => {
        if (!(await askConfirmation('移除這項增益或後果？'))) return;
        modifiers.splice(modifiers.indexOf(entry), 1);
        renderModifiers();
        renderAbilities();
        save();
      }, 'remove-ability'));
    }
    refresh();
    list.append(row);
  }
}

byId('add-effect').onclick = () => {
  modifiers.push({name:'', value:5, active:false});
  renderModifiers();
  const list = byId('effect-list');
  focusListEntry(list, list.lastElementChild.querySelector('.effect-name'));
  save();
};

function applyMode() {
  renderModifiers();
  form.classList.toggle('readonly', readonly);
  for (const field of fields) field.readOnly = readonly;
  byId('paste-character').disabled = readonly;
  mode.textContent = readonly ? '切換編輯' : '切換唯讀';
  mode.setAttribute('aria-pressed', String(readonly));
  renderAbilities();
}

mode.onclick = () => { readonly = !readonly; applyMode(); };
byId('add-keyword').onclick = () => addAbility('keyword');
byId('add-ability').onclick = () => addAbility('ability');
byId('add-flaw').onclick = () => addAbility('flaw');

function snapshot() {
  return Object.fromEntries([...fields.map(field => [field.name, field.value]), ['abilities', abilities], ['modifiers', modifiers]]);
}
function save() {
  try {
    localStorage.setItem(key, JSON.stringify(snapshot()));
    status.hidden = true;
  } catch {
    status.textContent = '無法儲存在此瀏覽器。你仍可複製角色資料。';
    status.hidden = false;
  }
}
function restore(data) {
  if (!data || typeof data !== 'object' || !(typeof data.flaws === 'string' || Array.isArray(data.abilities) || fields.some(field => Object.hasOwn(data, field.name)))) {
    throw new Error('Invalid character');
  }
  for (const field of fields) field.value = typeof data[field.name] === 'string' ? data[field.name] : '';
  abilities = readAbilities(data.abilities);
  const legacyFlaws = textValue(data.flaws).split(/\r\n|\n|\r/);
  for (const name of legacyFlaws.filter(line => line.trim())) {
    abilities.push({...emptyAbility('flaw'), name});
  }
  modifiers = readModifiers(data.modifiers);
  byId('legacy-effects').hidden = !form.elements.effects.value;
  renderModifiers();
  byId('legacy').hidden = !(form.elements.abilitiesLeft.value || form.elements.abilitiesRight.value);
  renderAbilities();
}
try {
  const stored = localStorage.getItem(key);
  if (stored) restore(JSON.parse(stored));
} catch {
  status.textContent = '無法讀取先前的角色資料。';
  status.hidden = false;
}
form.addEventListener('submit', event => event.preventDefault());
form.addEventListener('input', event => { if (event.target.name) save(); });
const transferDialog = byId('character-transfer');
const transferText = byId('character-text');
const transferError = byId('transfer-error');
const transferApply = byId('transfer-apply');

function openTransfer(text, copying) {
  byId('transfer-title').textContent = copying ? '複製角色資料' : '貼上角色資料';
  transferText.value = text;
  transferText.readOnly = copying;
  transferApply.hidden = copying;
  transferError.hidden = true;
  transferDialog.showModal();
  transferText.focus();
  if (copying) transferText.select();
}

byId('copy-character').onclick = async () => {
  const text = serializeCharacter(snapshot());
  try {
    await navigator.clipboard.writeText(text);
    notify('已複製角色資料。');
  } catch {
    openTransfer(text, true);
  }
};
byId('paste-character').onclick = () => openTransfer('', false);
byId('transfer-close').onclick = () => transferDialog.close();
byId('transfer-form').onsubmit = async event => {
  event.preventDefault();
  if (readonly || transferText.readOnly) return;
  let data;
  try {
    data = parseCharacterText(transferText.value);
  } catch (error) {
    transferError.textContent = error.message;
    transferError.hidden = false;
    return;
  }
  transferError.hidden = true;
  if ((fields.some(field => field.value) || abilities.length || modifiers.length) &&
      !(await askConfirmation('要用貼上的資料取代目前的角色嗎？'))) return;
  restore(data);
  save();
  transferDialog.close();
  notify('已載入角色資料。');
};
