'use strict';
const get = id => document.getElementById(id);
const [query, kind, theme] = ['q', 'kind', 'theme'].map(get);
const dialog = document.querySelector('dialog[aria-labelledby=policyTitle]');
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

const dateByRepo = {
  'oushiei120/digital-hongloumeng':'2026-12-25',
  'mira-jiayuan/RedChamber-ZHJA-Parallel':'2026-08-28',
  'TheWiseWolfHolo/hongloumeng-graph':'2026-10-02',
  'zenodo.org/records/18293967':'2026-01-18',
  'wangweilong334/hongloumeng':'2026-11-04',
  'old-world-books/dream':'2026-12-04',
  'iihao/honglou-atlas':'2026-11-05',
  'yuzhang-zhong/Dream-of-the-Red-Chamber-Emotional-Map':'2026-05-05',
  'changren-wcr/sunwen':'2022-08-06',
  'mizzlelover/daguanyuan-3d':'2026-09-29',
  'alanhou/red-chamber':'2026-12-20',
  'Veteran-xxy/honglou-zhiwen':'2026-10-29',
  'DreamOfXM/chinese-literature':'2026-09-07'
};

function getDate(project) {
  const url = new URL(project.source);
  const github = url.hostname === 'github.com';
  const key = github ? url.pathname.split('/').slice(1,3).join('/') : url.host + url.pathname;
  return {date:dateByRepo[key], event:github ? 'GitHub 建仓' : 'Zenodo 发布'};
}

// 按首要用途分组，一项只出现一次。类型和主题仍可交叉筛选。
const purposes = new Map([
  ['查原文与校勘', p => p.tags.includes('版本校勘') || p.type === '研究工具' && p.tags.includes('全文检索')],
  ['对照译本', p => p.tags.includes('翻译')],
  ['查图像与器物', p => p.type === '图像集' || p.tags.includes('物质文化')],
  ['探索园林空间', p => p.type === '三维展示' || p.tags[0] === '空间地理'],
  ['查人物关系', p => p.tags.includes('人物关系')]
]);
let view = 'all', selectedUse = '', newestFirst = true;

function makeCard(p) {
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
}

function renderUses(shown) {
  const groups = [...purposes.keys(), '其他'].map(label =>
    [label, shown.filter(p => p.purpose === label)]).filter(([,items]) => items.length);
  if (!groups.some(([name]) => name === selectedUse)) selectedUse = '';
  get('uses').replaceChildren();
  for (const [label, items] of [['',shown], ...groups]) {
    const button = document.createElement('button');
    button.textContent = (label || '全部功能') + ' ' + items.length;
    button.setAttribute('aria-pressed', String(selectedUse === label));
    button.onclick = () => {
      selectedUse = label;
      const index = [...get('uses').children].indexOf(button);
      render();
      get('uses').children[index].focus({preventScroll:true});
    };
    get('uses').append(button);
  }
  const visible = groups.filter(([name]) => !selectedUse || name === selectedUse);
  for (const [name, items] of visible) {
    const heading = document.createElement('h2');
    heading.textContent = name;
    get('results').append(heading, ...items.map(makeCard));
  }
  return selectedUse ? visible[0][1].length : shown.length;
}

function renderTime(shown) {
  const sorted = shown.map(p => ({p, ...getDate(p)})).sort((a,b) => {
    if (!a.date || !b.date) return Number(!!b.date) - Number(!!a.date);
    return (newestFirst ? -1 : 1) * a.date.localeCompare(b.date);
  });
  for (const {p,date,event} of sorted) {
    const entry = document.createElement('div');
    entry.className = 'entry';
    const marker = document.createElement('div');
    marker.className = 'marker';
    if (date) {
      const time = document.createElement('time');
      time.dateTime = date;
      time.textContent = date.replaceAll('-', '.');
      marker.append(time, document.createTextNode(event));
    } else marker.textContent = '日期待核';
    entry.append(marker, makeCard(p));
    get('results').append(entry);
  }
}

function render() {
  const term = query.value.trim().toLowerCase();
  const shown = projects.filter(p => (!kind.value || p.type === kind.value)
      && (!theme.value || p.tags.includes(theme.value)) && p.search.includes(term));
  get('uses').hidden = view !== 'use' || !shown.length;
  get('timeTools').hidden = view !== 'time' || !shown.length;
  get('results').className = view;
  get('results').replaceChildren();
  let total = shown.length;
  if (view === 'time') renderTime(shown);
  else if (view === 'use') total = renderUses(shown);
  else get('results').append(...shown.map(makeCard));
  get('count').textContent = total === projects.length ? '共 ' + total + ' 项' :
    '匹配 ' + total + ' / ' + projects.length + ' 项';
  get('reset').hidden = !(term || kind.value || theme.value || selectedUse);
  get('empty').hidden = total !== 0;
}

get('views').onclick = e => {
  const next = e.target.dataset.view;
  if (!next || !projects.length || view === next) return;
  view = next;
  selectedUse = '';
  for (const b of get('views').children) b.setAttribute('aria-pressed', String(b.dataset.view === view));
  render();
};
get('order').onclick = () => {
  newestFirst = !newestFirst;
  get('order').textContent = newestFirst ? '从新到旧 ↓' : '从旧到新 ↑';
  render();
};

async function init() {
  try {
    const response = await fetch('projects.csv');
    if (!response.ok) throw Error('HTTP ' + response.status);
    projects = readCSV(await response.text());
    for (const p of projects) {
      p.purpose = [...purposes].find(([,test]) => test(p))?.[0] || '其他';
    }
    for (const t of new Set(projects.map(p => p.type))) kind.add(new Option(t,t));
    for (const t of new Set(projects.flatMap(p => p.tags))) theme.add(new Option(t,t));
    query.oninput = kind.onchange = theme.onchange = render;
    get('reset').onclick = () => {
      query.value = kind.value = theme.value = selectedUse = '';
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

// 使用主站的公开反馈邮箱。只有用户提交时才向 FormSubmit 发送链接。
const recipient = 'oushieiwzr@gmail.com';
const projectLink = get('projectLink');
const statusLine = get('suggestStatus');
get('recommend').onclick = () => get('suggestion').showModal();
projectLink.oninput = () => {
  projectLink.setCustomValidity('');
  statusLine.textContent = '';
};
const submitButton = get('suggestForm').querySelector('button[type=submit]');
get('suggestForm').onsubmit = async e => {
  e.preventDefault();
  if (submitButton.disabled) return;
  const link = projectLink.value.trim();
  const url = new URL(link);
  if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password) {
    projectLink.setCustomValidity('请填写不含账号密码的 HTTP 或 HTTPS 公开链接');
    projectLink.reportValidity();
    return;
  }
  projectLink.readOnly = true;
  submitButton.disabled = true;
  submitButton.textContent = '正在提交…';
  statusLine.textContent = '';
  try {
    const response = await fetch('https://formsubmit.co/ajax/' + recipient, {
      method: 'POST',
      headers: {Accept:'application/json'},
      credentials: 'omit',
      referrerPolicy: 'origin',
      signal: AbortSignal.timeout(15000),
      body: new URLSearchParams({
        _subject: '【' + document.title + '】推荐收录',
        _captcha: 'false',
        _template: 'table',
        message: link
      })
    });
    const result = await response.json();
    if (/activat|confirm your email/i.test(result?.message || '')) {
      statusLine.textContent = '平台邮箱待确认，请稍后重试。';
    } else if (response.ok && (result?.success === true || result?.success === 'true')) {
      projectLink.value = '';
      statusLine.textContent = '推荐已提交，感谢分享！';
    } else {
      throw new Error('转发服务未确认接收');
    }
  } catch {
    statusLine.textContent = '未能确认提交结果。请稍后重试，或将链接发送至 ' + recipient;
  } finally {
    projectLink.readOnly = false;
    submitButton.disabled = false;
    submitButton.textContent = '提交推荐';
  }
};
