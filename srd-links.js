'use strict';

const srdAnchor = sectionNumber => 'srd-' + sectionNumber.replaceAll('.', '-');

function srdSubsectionNumber(line) {
  return line.match(/^### (\d+(?:\.\d+)+) (?!版)/)?.[1];
}

function srdAnchors(sections) {
  return new Set(sections.flatMap(section => [
    section.anchor,
    ...section.translation.map(srdSubsectionNumber).filter(Boolean).map(srdAnchor)
  ]));
}

function appendSrdLinks(target, text, anchors, page = '') {
  let cursor = 0;
  for (const match of text.matchAll(/§\s*(\d+(?:\.\d+)+)/g)) {
    const anchor = srdAnchor(match[1]);
    if (!anchors.has(anchor)) continue;
    const link = document.createElement('a');
    link.href = page + '#' + anchor;
    link.textContent = match[0];
    target.append(text.slice(cursor, match.index), link);
    cursor = match.index + match[0].length;
  }
  target.append(text.slice(cursor));
}
