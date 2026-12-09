'use strict';

// Each quick reference selects short passages or a table from the SRD.
const ruleGroups = [
  ['萬界巡旅速覽', [
    ['能力','2.1',[0]], ['關鍵詞','2.1.1',[0]], ['衍生詞','2.1.1',[5,11]],
    ['評值與精通','2.1.3',[0,1,2]], ['沒有相關能力','2.1.4',[0]],
    ['擲骰','2.3.5',[1,2,3]], ['額外成功','2.3.6',[1,2]],
    ['效益與後果','2.8.6',[0],'table']
  ]],
  ['創建角色', [
    ['隨玩隨建','3.1',[0]], ['關鍵詞','3.2',[0,2]], ['角色概念範例','3.1.1',[],'inline'],
    ['缺陷','3.3',[0]], ['分配評值','3.4',[2,3,4,8]], ['短文法','3.5.2',[0]],
    ['配角','6.1',[0]]
  ]],
  ['對抗', [
    ['界定對抗','2.3.1',[1,2,3,4]], ['對抗程序','4.1.1',[1,2,3,4,5,6,7]],
    ['阻力表','2.3.3',[0],'inline'], ['擲骰','2.3.5',[1,2,3]],
    ['額外成功','2.3.6',[1,2]], ['修正值','2.4.1',[],'table'],
    ['增幅','2.6.1',[0,1,2]], ['妨礙','2.7.1',[0,1]], ['結果','2.3.7',[2,3,4]]
  ]],
  ['團體對抗', [
    ['團體對抗','4.2',[0]], ['合計成功次數','4.2.1',[6,8,9,11]],
    ['個別效益與後果','4.2.1',[12,13]], ['多名參與者，一項成果','4.3.1',[1,2,3,4,5]]
  ]],
  ['計分序列', [
    ['計分序列','5.2',[0,1,2]], ['結算點表','5.2.1',[0],'inline'], ['計分序列結果表','5.2.2',[0],'inline'],
    ['乘勝追擊','5.2.3',[0]], ['冒險一搏','5.2.4',[0,1]], ['防守應對','5.2.5',[0]]
  ]],
  ['押注序列', [
    ['押注序列','5.3',[0]], ['優勢點交鋒表','5.3.1',[2],'inline'], ['押注序列結果表','5.3.2',[0],'inline'],
    ['背水一注','5.3.4',[0]], ['再戰機會','5.3.5',[0,1,2]]
  ]],
  ['連鎖序列', [
    ['連鎖序列','5.4',[0,1]], ['決心點損失表','5.4.1',[0,1],'inline'],
    ['連鎖序列結果表','5.4.2',[0],'inline'], ['以後果抵銷決心點損失','5.4.3',[2,3,4,5,6,7,8]],
    ['NPC 決心點','5.4.5',[0,1,3,5]], ['恢復決心點','5.4.11',[0,11]]
  ]],
  ['團體序列', [
    ['團體序列概述','5.1.2',[0,3]], ['協助','5.1.10',[0]], ['加入進行中的對抗','5.1.9',[0]],
    ['判定整體結果','5.1.11',[0,1,2,3]]
  ]],
  ['經驗點與故事點', [
    ['獲得經驗點','8.1',[0,1,2,6,7]], ['提升你的角色','8.2',[0,12]],
    ['故事點池','7.1',[0,1]], ['補充故事點','7.1.2',[1,2,3,4,5]], ['用故事點取得成功','7.2',[0]],
    ['情節修改','7.3',[1,2]]
  ]],
  ['恢復', [
    ['後果消退','2.8.3',[0]], ['恢復阻力','2.8.3',[8,11]], ['效益消退','2.8.4',[0,1]],
    ['恢復決心點','5.4.11',[0,11],'inline']
  ]]
];

// Only tool instructions live here. Rule excerpts and tables come from the SRD.
const sheetHelp = {
  concept: { rule: ['角色概念', '3.0', [4]] },
  hook: { rule: ['敘事鉤子', '3.0', [6]] },
  effects: {
    rule: ['增益與後果', '2.8.6', [0], 'table'],
    usage: '點選項目可切換套用狀態。增益顯示綠色，後果顯示紅色。已套用的修正值會計入複製的目標值。編輯時可用 −5、+5 調整。'
  },
  keyword: { rule: ['關鍵詞', '2.1', [1]], usage: '按「新增關鍵詞」，填寫名稱與評值。' },
  breakout: {
    rule: ['衍生詞', '2.1.1', [5, 11]],
    usage: '在所屬關鍵詞下新增，評值欄只填加值，例如 +20。系統會將加值加到該關鍵詞的評值。'
  },
  ability: { rule: ['獨立詞', '2.1', [3]], usage: '按「新增獨立詞」，填寫名稱與評值。' },
  rating: {
    rule: ['評值與精通', '2.1.3', [0, 2]],
    usage: '可輸入 30 或 10M、50 或 10M2。切換唯讀後，點選詞條可複製「目標值#名稱」。'
  },
  flaws: { rule: ['缺陷', '2.1.2', [0, 1]] },
  slots: { rule: ['未使用的能力欄位', '3.1.1', [9, 10, 15]] },
  reputation: { rule: ['聲望', '8.2', [13]] },
  xp: { rule: ['經驗點', '8.2', [0]] }
};

const reference = document.getElementById('rule-page');
const referenceNav = document.getElementById('chapters');
const tip = document.getElementById('rule-tip');
const tipTitle = document.getElementById('rule-tip-title');
const tipBody = document.getElementById('rule-tip-body');
const tipLink = document.getElementById('rule-tip-link');
const sections = new Map();
let anchors;
let trigger = null;
let pinned = false;
let closeTimer;

function node(tag, text) {
  const element = document.createElement(tag);
  if (text !== undefined) element.textContent = text;
  return element;
}

function closeTip() {
  clearTimeout(closeTimer);
  trigger?.setAttribute('aria-expanded', 'false');
  tip.hidden = true;
  trigger = null;
  pinned = false;
}

function deferClose() {
  clearTimeout(closeTimer);
  if (!pinned) closeTimer = setTimeout(() => {
    if (!tip.contains(document.activeElement)) closeTip();
  }, 150);
}

function placeTip() {
  if (!trigger) return;
  const bounds = trigger.getBoundingClientRect();
  const margin = 12;
  const viewportWidth = document.documentElement.clientWidth;
  const viewportHeight = document.documentElement.clientHeight;
  tip.style.left = Math.max(margin, Math.min(bounds.left, viewportWidth - tip.offsetWidth - margin)) + 'px';
  const below = bounds.bottom + 6;
  const above = bounds.top - tip.offsetHeight - 6;
  tip.style.top = Math.max(margin, Math.min(
    below + tip.offsetHeight <= viewportHeight - margin || above < margin ? below : above,
    viewportHeight - tip.offsetHeight - margin
  )) + 'px';
}

function previewTable(section, format) {
  if (format === 'table') return section.table;
  if (format === 'inline') return section.translation.filter(line => line.startsWith('|'))
    .map(line => line.slice(1, -1).split('|'));
  return null;
}

function appendPreviewTable(rows) {
  if (!rows?.length) return;
  const wrapper = node('div');
  wrapper.className = 'rule-tip-table';
  const table = node('table');
  const head = table.createTHead().insertRow();
  for (const label of rows[0]) {
    const cell = node('th', label);
    cell.scope = 'col';
    head.append(cell);
  }
  const body = table.createTBody();
  for (const row of rows.slice(1)) {
    const cells = body.insertRow();
    for (const value of row) cells.insertCell().textContent = value;
  }
  wrapper.append(table);
  tipBody.append(wrapper);
}

function openTip(button, [title, id, indexes, table], keepOpen = false, usage) {
  const section = sections.get(id);
  if (!section) return;
  clearTimeout(closeTimer);
  if (trigger !== button) closeTip();
  trigger = button;
  pinned ||= keepOpen;
  trigger.setAttribute('aria-expanded', 'true');
  tipTitle.textContent = title;
  tipLink.href = 'srd.html#' + section.anchor;
  tipLink.textContent = '閱讀 SRD §' + id;
  tipBody.replaceChildren();
  if (usage) {
    const instruction = node('p', usage);
    instruction.className = 'rule-tip-usage';
    tipBody.append(instruction);
  }
  for (const index of indexes) {
    const paragraph = section.translation[index];
    if (paragraph && !/^(### |\|)/.test(paragraph)) {
      const excerpt = node('p');
      appendSrdLinks(excerpt, paragraph.replace(/^\* /, ''), anchors, 'srd.html');
      tipBody.append(excerpt);
    }
  }
  appendPreviewTable(previewTable(section, table));
  if (!tipBody.childElementCount) tipBody.append(node('p', section.title));
  tip.hidden = false;
  tip.scrollTop = 0;
  placeTip();
}

function makeTipButton(spec, usage, inline = false) {
  const button = node('button', inline ? '?' : spec[0]);
  button.type = 'button';
  button.className = inline ? 'sheet-help-button' : 'rule-term';
  if (inline) button.setAttribute('aria-label', spec[0] + '說明');
  button.setAttribute('aria-controls', tip.id);
  button.setAttribute('aria-expanded', 'false');
  button.addEventListener('pointerenter', event => {
    if (event.pointerType === 'mouse' && (!pinned || trigger === button)) openTip(button, spec, false, usage);
  });
  button.addEventListener('pointerleave', () => {
    if (trigger === button) deferClose();
  });
  button.addEventListener('click', () => {
    if (trigger === button && pinned) closeTip();
    else openTip(button, spec, true, usage);
  });
  return button;
}

const rulesDisclosure = document.getElementById('rules');

function renderReference() {
  closeTip();
  const chapterHash = location.hash.match(/^#rules-(\d+)$/);
  const sourcePage = Number(chapterHash?.[1]) || 3;
  const index = Math.min(ruleGroups.length - 1, Math.max(0, sourcePage - 3));
  for (const [position, link] of [...referenceNav.children].entries()) {
    if (position === index) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  if (!sections.size) return;
  const [title, rules] = ruleGroups[index];
  const list = node('ul');
  list.className = 'rule-terms';
  for (const spec of rules) {
    const item = node('li');
    item.append(makeTipButton(spec));
    list.append(item);
  }
  reference.replaceChildren(node('h2', title), list);
}

for (const [index, [title]] of ruleGroups.entries()) {
  const link = node('a', title);
  link.href = '#rules-' + (index + 3);
  referenceNav.append(link);
}
tip.addEventListener('pointerenter', () => clearTimeout(closeTimer));
tip.addEventListener('pointerleave', deferClose);
tip.addEventListener('focusout', event => {
  if (!pinned && !tip.contains(event.relatedTarget) && event.relatedTarget !== trigger) deferClose();
});
document.getElementById('rule-tip-close').addEventListener('click', () => {
  const button = trigger;
  closeTip();
  button?.focus({preventScroll:true});
});
document.addEventListener('pointerdown', event => {
  if (trigger && !tip.contains(event.target) && !trigger.contains(event.target)) closeTip();
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && trigger) {
    const button = trigger;
    closeTip();
    button.focus({preventScroll:true});
  }
  if (event.key === 'Tab' && pinned && event.target === trigger && !event.shiftKey) {
    event.preventDefault();
    tipLink.focus({preventScroll:true});
  }
});
window.addEventListener('resize', placeTip);
window.addEventListener('scroll', event => {
  if (!tip.contains(event.target)) placeTip();
}, true);
function syncReferenceLocation() {
  if (/^#rules(?:-\d+)?$/.test(location.hash)) rulesDisclosure.open = true;
  renderReference();
}

rulesDisclosure.addEventListener('toggle', () => {
  if (!rulesDisclosure.open && rulesDisclosure.contains(trigger)) closeTip();
});
window.addEventListener('hashchange', syncReferenceLocation);
syncReferenceLocation();
fetch('srd-data.json').then(response => {
  if (!response.ok) throw new Error('SRD unavailable');
  return response.json();
}).then(data => {
  anchors = srdAnchors(data);
  for (const section of data) if (!sections.has(section.id)) sections.set(section.id, section);
  for (const slot of document.querySelectorAll('[data-sheet-help]')) {
    const { rule, usage } = sheetHelp[slot.dataset.sheetHelp];
    if (sections.has(rule[1])) slot.append(makeTipButton(rule, usage, true));
  }
  renderReference();
}).catch(() => {
  reference.textContent = '無法載入規則參照。請重新整理。';
});
