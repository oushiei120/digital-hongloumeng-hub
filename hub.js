'use strict';
const get = id => document.getElementById(id);
const [query, kind, theme] = ['q', 'kind', 'theme'].map(get);
const dialog = document.querySelector('dialog');
get('policy').onclick = () => dialog.showModal();
const columns = ['项目名称','项目介绍','资源类型','研究主题','开放程度','使用许可','项目主页','源代码／数据地址'];
let projects = [];

// CSV 的引号内允许逗号、换行和成对的双引号。
function readCSV(text) {
  const rows = [];
  let quoted = false, field = '', row = [];
  for (let i = 0; i <= text.length; i++) {
    const ch = text[i];
    if (ch === '"') {
      if (quoted && text[i+1] === '"') { field += '"'; i++; }
      else quoted = !quoted;
    } else if (!quoted && (ch === ',' || ch === '\n' || ch === undefined)) {
      row.push(field.trim());
      field = '';
      if (ch !== ',') {
        if (row.some(Boolean)) rows.push(row);
        row = [];
      }
    } else field += ch;
  }
  if (quoted || rows.shift()?.join(',') !== columns.join(',') || !rows.length) throw Error('目录格式错误');
  return rows.map(r => {
    if (r.length !== 8 || r.some(x => !x) || r.slice(6).some(u => new URL(u).protocol !== 'https:')) {
      throw Error('请核对项目字段及链接');
    }
    const [name, desc, type, tags, access, license, home, source] = r;
    return {name, desc, type, tags:tags.split('、'), access, license, home, source,
            search:r.slice(0,6).join(' ').toLowerCase()};
  });
}

function render() {
  const term = query.value.trim().toLowerCase();
  const shown = projects.filter(p => (!kind.value || p.type === kind.value)
      && (!theme.value || p.tags.includes(theme.value)) && p.search.includes(term));
  get('count').textContent = shown.length === projects.length ? '共 ' + shown.length + ' 项' :
    '匹配 ' + shown.length + ' / ' + projects.length + ' 项';
  get('reset').hidden = !(term || kind.value || theme.value);
  get('empty').hidden = shown.length !== 0;
  const cards = shown.map(p => {
    const card = get('card').content.cloneNode(true);
    const el = s => card.querySelector(s);
    el('h3').textContent = p.name;
    el('.introText').textContent = p.desc;
    el('.topics').textContent = p.tags.join(' · ');
    for (const key of ['type','access','license']) el('.'+key).textContent = p[key];
    for (const key of ['home','source']) {
      const link = el('.'+key);
      link.href = p[key];
      link.setAttribute('aria-label', p.name + ' ' + link.textContent);
    }
    return card;
  });
  get('results').replaceChildren(...cards);
}

async function init() {
  try {
    const response = await fetch('projects.csv');
    if (!response.ok) throw Error('HTTP ' + response.status);
    projects = readCSV(await response.text());
    for (const t of new Set(projects.map(p => p.type))) kind.add(new Option(t,t));
    for (const t of new Set(projects.flatMap(p => p.tags))) theme.add(new Option(t,t));
    query.oninput = kind.onchange = theme.onchange = render;
    get('reset').onclick = () => {
      query.value = kind.value = theme.value = '';
      render();
      query.focus();
    };
    render();
  } catch (error) {
    get('count').textContent = '';
    get('error').hidden = false;
    query.disabled = kind.disabled = theme.disabled = true;
    console.error(error);
  }
}
init();
