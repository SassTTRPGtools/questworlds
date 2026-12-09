'use strict';

const characterTextTitle = '萬界巡旅角色表';
const characterTextFields = {
  campaign: '戰役', name: '角色姓名', player: '玩家姓名', concept: '角色概念',
  hook: '敘事鉤子', flaws: '缺陷', slots: '未使用的能力欄位', reputation: '聲望',
  xp: '經驗點', effects: '舊版備註', abilitiesLeft: '舊版能力左欄', abilitiesRight: '舊版能力右欄'
};

function encodeCharacterCell(value) {
  return value.replace(/[\\｜\r\n]/g, char => ({'\\':'\\\\','｜':'\\|','\r':'\\r','\n':'\\n'})[char]);
}

function decodeCharacterCell(value) {
  return value.replace(/\\([\\|rn])/g, (_, char) => ({'\\':'\\','|':'｜',r:'\r',n:'\n'})[char]);
}

function serializeCharacter(data) {
  const lines = [characterTextTitle, ''];
  for (const [key, label] of Object.entries(characterTextFields)) {
    const value = data[key] ?? '';
    if (!value && ['flaws', 'effects', 'abilitiesLeft', 'abilitiesRight'].includes(key)) continue;
    const [first, ...rest] = value.split(/\r\n|\n|\r/);
    lines.push(label + '：' + first, ...rest.map(line => '  │ ' + line));
  }
  lines.push('', '關鍵詞與能力');
  for (const ability of data.abilities) {
    const type = {keyword:'關鍵詞', ability:'獨立詞', flaw:'缺陷'}[ability.kind];
    lines.push(type + '｜' + encodeCharacterCell(ability.rating) + '｜' + encodeCharacterCell(ability.name));
    for (const child of ability.children) {
      lines.push('  衍生詞｜' + encodeCharacterCell(child.bonus) + '｜' + encodeCharacterCell(child.name));
    }
  }
  lines.push('', '增益與後果');
  for (const entry of data.modifiers) {
    const value = entry.value >= 0 ? '+' + entry.value : String(entry.value);
    lines.push((entry.active ? '啟用' : '停用') + '｜' + value + '｜' + encodeCharacterCell(entry.name));
  }
  return lines.join('\n');
}

function parseCharacterText(text) {
  const lines = text.replace(/^\uFEFF/, '').split(/\r\n|\n|\r/);
  while (lines.length && !lines[0].trim()) lines.shift();
  if (lines.shift()?.trim() !== characterTextTitle) throw new Error('找不到角色表標題。');
  const fields = new Map(Object.entries(characterTextFields).map(([key, label]) => [label, key]));
  const data = {abilities:[], modifiers:[]};
  let section = 'fields';
  let field = null;
  let keyword = null;
  for (const [index, line] of lines.entries()) {
    const invalid = () => new Error('角色資料第 ' + (index + 2) + ' 行的格式有誤。');
    if (!line.trim()) continue;
    if (line === '關鍵詞與能力' && section === 'fields') {
      section = 'abilities';
      continue;
    }
    if (line === '增益與後果' && section === 'abilities') {
      section = 'modifiers';
      continue;
    }
    if (section === 'fields') {
      if (line.startsWith('  │ ') && field) {
        data[field] += '\n' + line.slice(4);
        continue;
      }
      const separator = line.indexOf('：');
      field = fields.get(line.slice(0, separator));
      if (separator < 0 || !field || Object.hasOwn(data, field)) throw invalid();
      data[field] = line.slice(separator + 1);
      continue;
    }
    const parts = line.trimStart().split('｜');
    if (parts.length !== 3) throw invalid();
    const [type, rawValue, rawName] = parts;
    const value = decodeCharacterCell(rawValue);
    const name = decodeCharacterCell(rawName);
    if (section === 'abilities') {
      if (type === '衍生詞' && keyword) {
        keyword.children.push({name, bonus:value});
      } else if (type === '關鍵詞' || type === '獨立詞' || type === '缺陷') {
        const ability = {kind:{關鍵詞:'keyword', 獨立詞:'ability', 缺陷:'flaw'}[type], name, rating:value, children:[]};
        data.abilities.push(ability);
        keyword = ability.kind === 'keyword' ? ability : null;
      } else {
        throw invalid();
      }
    } else {
      const modifier = Number(value);
      if (!['啟用','停用'].includes(type) || !/^[+-]?\d+$/.test(value) ||
          !Number.isSafeInteger(modifier) || modifier % 5 !== 0) throw invalid();
      data.modifiers.push({name, value:modifier, active:type === '啟用'});
    }
  }
  if (section !== 'modifiers' || !Object.hasOwn(data, 'name')) throw new Error('角色資料不完整。');
  return data;
}
