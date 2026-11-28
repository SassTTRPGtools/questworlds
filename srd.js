'use strict';

const directory = document.getElementById('srd-directory');
const content = document.getElementById('srd-sections');
const status = document.getElementById('srd-status');
const query = document.getElementById('srd-query');
const backToTop = document.getElementById('srd-back-to-top');

function updateBackToTop() {
  backToTop.hidden = window.scrollY < 300;
}

backToTop.addEventListener('click', () => {
  window.scrollTo({
    top: 0,
    behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'
  });
});
window.addEventListener('scroll', updateBackToTop, {passive:true});
updateBackToTop();

function make(tag, value) {
  const node = document.createElement(tag);
  if (value !== undefined) node.textContent = value;
  return node;
}

function appendTable(target, [header, ...rows]) {
  const wrapper = make('div');
  wrapper.className = 'srd-table';
  wrapper.tabIndex = 0;
  wrapper.setAttribute('role', 'region');
  wrapper.setAttribute('aria-label', header.join('、'));
  const table = make('table');
  const head = table.createTHead().insertRow();
  for (const label of header) {
    const cell = make('th', label);
    cell.scope = 'col';
    head.append(cell);
  }
  const body = table.createTBody();
  for (const row of rows) {
    const line = body.insertRow();
    for (const value of row) line.insertCell().textContent = value;
  }
  wrapper.append(table);
  target.append(wrapper);
}

function appendTranslation(article, lines, anchors) {
  let target = article;
  let stack = [];
  for (let index = 0; index < lines.length; index++) {
    const line = lines[index];
    if (line.startsWith('### ')) {
      target = make('section');
      target.className = 'srd-subsection';
      const number = srdSubsectionNumber(line);
      if (number && !article.querySelector('#' + srdAnchor(number))) target.id = srdAnchor(number);
      target.append(make('h3', line.slice(4)));
      article.append(target);
      stack = [];
      continue;
    }
    if (line.startsWith('|')) {
      const rows = [];
      while (index < lines.length && lines[index].startsWith('|')) {
        rows.push(lines[index].slice(1, -1).split('|'));
        index++;
      }
      index--;
      appendTable(target, rows);
      stack = [];
      continue;
    }
    if (line.startsWith(':') && line.includes('｜')) {
      const glossary = make('dl');
      glossary.className = 'srd-glossary';
      while (index < lines.length && lines[index].startsWith(':')) {
        const separator = lines[index].indexOf('｜');
        glossary.append(make('dt', lines[index].slice(1, separator)),
          make('dd', lines[index].slice(separator + 1)));
        index++;
      }
      index--;
      target.append(glossary);
      stack = [];
      continue;
    }
    const item = line.match(/^( *)(\* |\d+\. )(.*)/);
    if (!item) {
      stack = [];
      const paragraph = make('p');
      appendSrdLinks(paragraph, line.trim(), anchors);
      target.append(paragraph);
      continue;
    }
    const depth = item[1].length;
    const kind = item[2] === '* ' ? 'ul' : 'ol';
    while (stack.length && stack.at(-1).depth > depth) stack.pop();
    if (stack.at(-1)?.depth === depth && stack.at(-1).kind !== kind) stack.pop();
    if (stack.at(-1)?.depth !== depth) {
      const list = make(kind);
      if (kind === 'ol') list.start = Number.parseInt(item[2], 10);
      (stack.at(-1)?.list.lastElementChild ?? target).append(list);
      stack.push({depth, kind, list});
    }
    const listItem = make('li');
    appendSrdLinks(listItem, item[3], anchors);
    stack.at(-1).list.append(listItem);
  }
}

function render(sections) {
  const groups = new Map();
  const anchors = srdAnchors(sections);
  const records = sections.map(section => {
    const label = section.id + ' ' + section.title;
    const link = make('a', label);
    link.href = '#' + section.anchor;
    const chapter = section.id.split('.')[0];
    if (!groups.has(chapter)) {
      const group = make('div');
      group.className = 'srd-nav-group';
      directory.append(group);
      groups.set(chapter, group);
    }
    const group = groups.get(chapter);
    if (!group.children.length) link.className = 'srd-chapter-link';
    group.append(link);

    const article = make('section');
    article.className = 'srd-section';
    article.id = section.anchor;
    article.append(make('h2', label));
    appendTranslation(article, section.translation, anchors);
    if (section.id === '0.1.2') {
      const logo = make('img');
      logo.className = 'srd-license-logo';
      logo.src = 'qw-stamp.png';
      logo.alt = 'QuestWorlds 標誌';
      logo.width = 120;
      logo.height = 120;
      const logoInstruction = [...article.querySelectorAll('p')]
        .find(paragraph => paragraph.textContent === '並附上我們的標誌。');
      if (logoInstruction) logoInstruction.after(logo);
      else article.append(logo);
    }
    if (section.table) appendTable(article, section.table);
    content.append(article);
    return {article, group, link, searchText:[label,section.en,...section.translation,...(section.table?.flat() ?? [])].join('\n').toLowerCase()};
  });
  function updateSearch() {
    const terms = query.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
    let count = 0;
    for (const group of groups.values()) group.hidden = true;
    for (const item of records) {
      const match = terms.every(term => item.searchText.includes(term));
      item.article.hidden = !match;
      item.link.hidden = !match;
      if (match) {
        count++;
        item.group.hidden = false;
      }
    }
    status.textContent = count ? '' : '找不到符合的規則。';
  }
  function updateHash() {
    const destination = document.getElementById(location.hash.slice(1));
    const target = records.find(item => item.article.contains(destination));
    for (const item of records) item.link.removeAttribute('aria-current');
    if (!target) return;
    target.link.setAttribute('aria-current','location');
    if (target.article.hidden) {
      query.value = '';
      updateSearch();
    }
    destination.scrollIntoView();
  }
  query.addEventListener('input', updateSearch);
  window.addEventListener('hashchange', updateHash);
  updateSearch();
  updateHash();
}

fetch('srd-data.json')
  .then(response => {
    if (!response.ok) throw new Error('SRD unavailable');
    return response.json();
  })
  .then(render)
  .catch(() => { status.textContent = '無法載入 SRD 規則。請重新整理。'; });
