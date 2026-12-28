import { renderMarkdown, sanitizeUrl } from './md.js';

const APP_VERSION = '1.0.0';
export const ACTIVE_COURSE_KEY = 'study15.activeCourse';
const DEFAULT_COURSE_ID = 'cs15';
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const ANSWER_KEY_RE = /^(\d+)-(\d+)$/;

export const COURSES = {
  cs15: {
    dataUrl: './data/curriculum.json',
    storageKey: 'cs15.progress.v1',
    label: 'コーディング＆セキュリティ',
  },
  art15: {
    dataUrl: './data/art-curriculum.json',
    storageKey: 'art15.progress.v1',
    label: '絵の理論（色彩・構図・解剖学）',
  },
  ai15: {
    dataUrl: './data/ai-curriculum.json',
    storageKey: 'ai15.progress.v1',
    label: 'AI基礎（基礎から応用まで）',
  },
  cg15: {
    dataUrl: './data/cg-curriculum.json',
    storageKey: 'cg15.progress.v1',
    label: '3D制作（基礎から応用・今の傾向まで）',
  },
  vc15: {
    dataUrl: './data/vc-curriculum.json',
    storageKey: 'vc15.progress.v1',
    label: 'AIとつくるソフトウェア（バイブコーディングとSEの仕事）',
  },
  tradeoffs15: {
    dataUrl: './data/tradeoffs-curriculum.json',
    storageKey: 'tradeoffs15.progress.v1',
    label: '商売を見抜く（いくら残る・なぜ買う・数字の読み方）',
  },
  econ15: {
    dataUrl: './data/econ-curriculum.json',
    storageKey: 'econ15.progress.v1',
    label: 'お金の流れを読む（物価・金利・為替・景気）',
  },
  foresight15: {
    dataUrl: './data/foresight-curriculum.json',
    storageKey: 'foresight15.progress.v1',
    label: '市場の未来を読む（大きさ・構造・予測の答え合わせ）',
  },
  aibiz15: {
    dataUrl: './data/aibiz-curriculum.json',
    storageKey: 'aibiz15.progress.v1',
    label: 'AI時代の一人商売（変わる仕事・売れる仕組み・守るルール）',
  },
  quants15: {
    dataUrl: './data/quants-curriculum.json',
    storageKey: 'quants15.progress.v1',
    label: 'クオンツ入門15分：データと数理で市場を読む',
  },
  securities15: {
    dataUrl: './data/securities-curriculum.json',
    storageKey: 'securities15.progress.v1',
    label: '証券入門15分：株・債券・投資信託・NISAと口座を一から知る',
  },
  crypto15: {
    dataUrl: './data/crypto-curriculum.json',
    storageKey: 'crypto15.progress.v1',
    label: 'クリプト・DeFi構造入門15分：チェーン・署名・DEXと国内規制',
  },
  cedges15: {
    dataUrl: './data/cedges-curriculum.json',
    storageKey: 'cedges15.progress.v1',
    label: 'クリプト取引所とエッジ事典15分：市場構造・発見6ルートと45選の検証教訓',
  },
  arb15: {
    dataUrl: './data/arb-curriculum.json',
    storageKey: 'arb15.progress.v1',
    label: 'アービトラージ入門15分：一物一価・裁定の限界と市場横断の構造',
  },
  deriv15: {
    dataUrl: './data/deriv-curriculum.json',
    storageKey: 'deriv15.progress.v1',
    label: 'オプション・デリバティブ入門15分：金利・先物・オプション数理と仕組債の構造',
  },
};

const KNOWN_CATEGORIES = [
  'coding',
  'security',
  'botter',
  'botternow',
  'fx',
  'ai',
  'cg',
  'vc',
  'tradeoffs',
  'econ',
  'foresight',
  'aibiz',
  'quants',
  'securities',
  'crypto',
  'cedges',
  'arb',
  'deriv',
  'drawing',
  'anatomy',
  'color',
  'composition',
  'presentation',
];

let activeCourseId = DEFAULT_COURSE_ID;
let curriculum = null;
let progress = createEmptyProgress();
let currentListFilter = 'all';
let isSwitchingCourse = false;
let courseLoadSeq = 0;

export function isValidCourseId(courseId) {
  return typeof courseId === 'string' && Object.prototype.hasOwnProperty.call(COURSES, courseId);
}

export function getCourseConfig(courseId = activeCourseId) {
  return isValidCourseId(courseId) ? COURSES[courseId] : COURSES[DEFAULT_COURSE_ID];
}

export function getSavedCourseId(storage = typeof window !== 'undefined' ? window.localStorage : null) {
  try {
    const saved = storage ? storage.getItem(ACTIVE_COURSE_KEY) : null;
    return isValidCourseId(saved) ? saved : DEFAULT_COURSE_ID;
  } catch {
    return DEFAULT_COURSE_ID;
  }
}

export function saveActiveCourseId(courseId, storage = typeof window !== 'undefined' ? window.localStorage : null) {
  if (!isValidCourseId(courseId)) return false;
  try {
    if (storage) storage.setItem(ACTIVE_COURSE_KEY, courseId);
    return true;
  } catch {
    return false;
  }
}

// ---------- Date & Progress Utilities ----------

export function getLocalDateString(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function isValidDateString(str) {
  if (typeof str !== 'string' || !DATE_RE.test(str)) return false;
  const [y, m, d] = str.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
}

export function shiftDateString(dateStr, deltaDays) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d + deltaDays);
  return getLocalDateString(dt);
}

export function createEmptyProgress() {
  return {
    version: 1,
    completed: {},
    answers: {},
    studyDays: [],
  };
}

function isPlainObject(val) {
  return val !== null && typeof val === 'object' && !Array.isArray(val);
}

/**
 * Strictly validate imported/stored progress JSON.
 * Unknown top-level keys and unknown day/question keys are ignored.
 * Invalid types for known fields fail validation.
 */
export function validateProgress(raw, data) {
  if (!isPlainObject(raw)) {
    return { ok: false, error: 'JSONのルートがオブジェクトではありません。' };
  }
  if (raw.version !== 1) {
    return { ok: false, error: '対応していないバージョンです（version: 1 のみ対応）。' };
  }
  if (!isPlainObject(raw.completed)) {
    return { ok: false, error: 'completed の形式が正しくありません。' };
  }
  if (!isPlainObject(raw.answers)) {
    return { ok: false, error: 'answers の形式が正しくありません。' };
  }
  if (!Array.isArray(raw.studyDays)) {
    return { ok: false, error: 'studyDays が配列ではありません。' };
  }

  const validDays = new Map();
  if (data && Array.isArray(data.days)) {
    for (const day of data.days) {
      validDays.set(String(day.day), day);
    }
  }

  const completed = {};
  for (const [key, value] of Object.entries(raw.completed)) {
    if (!/^\d+$/.test(key)) continue; // ignore unknown keys
    if (validDays.size > 0 && !validDays.has(key)) continue;
    if (!isValidDateString(value)) {
      return { ok: false, error: `completed["${key}"] の日付形式が不正です。` };
    }
    completed[key] = value;
  }

  const answers = {};
  for (const [key, value] of Object.entries(raw.answers)) {
    const match = ANSWER_KEY_RE.exec(key);
    if (!match) continue; // ignore unknown keys
    const dayKey = match[1];
    const qIdx = Number(match[2]);
    if (validDays.size > 0) {
      const dayObj = validDays.get(dayKey);
      if (!dayObj || !Array.isArray(dayObj.quiz) || qIdx >= dayObj.quiz.length) {
        continue;
      }
    }
    if (!isPlainObject(value) || typeof value.correct !== 'boolean' || !isValidDateString(value.at)) {
      return { ok: false, error: `answers["${key}"] の形式が不正です。` };
    }
    answers[key] = { correct: value.correct, at: value.at };
  }

  const studyDaySet = new Set();
  for (const item of raw.studyDays) {
    if (!isValidDateString(item)) {
      return { ok: false, error: 'studyDays に不正な日付が含まれています。' };
    }
    studyDaySet.add(item);
  }

  return {
    ok: true,
    data: {
      version: 1,
      completed,
      answers,
      studyDays: Array.from(studyDaySet).sort(),
    },
  };
}

export function loadProgress(courseId, data, storage = typeof window !== 'undefined' ? window.localStorage : null) {
  if (!isValidCourseId(courseId)) {
    throw new Error(`Unknown courseId: ${String(courseId)}`);
  }
  const { storageKey } = COURSES[courseId];
  try {
    const raw = storage ? storage.getItem(storageKey) : null;
    if (!raw) return createEmptyProgress();
    const parsed = JSON.parse(raw);
    const result = validateProgress(parsed, data);
    if (!result.ok) {
      const empty = createEmptyProgress();
      saveProgress(courseId, empty, storage);
      return empty;
    }
    return result.data;
  } catch {
    const empty = createEmptyProgress();
    saveProgress(courseId, empty, storage);
    return empty;
  }
}

export function saveProgress(courseId, nextProgress, storage = typeof window !== 'undefined' ? window.localStorage : null) {
  if (!isValidCourseId(courseId)) return false;
  const { storageKey } = COURSES[courseId];
  try {
    if (storage) storage.setItem(storageKey, JSON.stringify(nextProgress));
    return true;
  } catch {
    return false;
  }
}

export function calculateStreak(prog, today = getLocalDateString()) {
  const daysSet = new Set(prog.studyDays);
  for (const d of Object.values(prog.completed)) {
    if (isValidDateString(d)) daysSet.add(d);
  }

  const studiedToday = daysSet.has(today);
  const yesterday = shiftDateString(today, -1);
  let cursor = studiedToday ? today : daysSet.has(yesterday) ? yesterday : null;
  let streak = 0;

  while (cursor && daysSet.has(cursor)) {
    streak++;
    cursor = shiftDateString(cursor, -1);
  }
  return { streak, studiedToday };
}

function getWrongReviewItems(data, prog) {
  const items = [];
  for (const day of data.days) {
    for (let qIndex = 0; qIndex < day.quiz.length; qIndex++) {
      const key = `${day.day}-${qIndex}`;
      const record = prog.answers[key];
      if (record && record.correct === false) {
        items.push({ day, qIndex, question: day.quiz[qIndex], key });
      }
    }
  }
  return items;
}

function getCategoryStats(data, prog) {
  const stats = {};
  for (const [catKey, label] of Object.entries(data.categories || {})) {
    stats[catKey] = { key: catKey, label, total: 0, completed: 0 };
  }
  for (const day of data.days) {
    if (!stats[day.category]) {
      stats[day.category] = { key: day.category, label: day.category, total: 0, completed: 0 };
    }
    stats[day.category].total++;
    if (prog.completed[String(day.day)]) {
      stats[day.category].completed++;
    }
  }
  return Object.values(stats);
}

// ---------- DOM Helpers ----------

function el(tag, attrs = null, ...children) {
  const node = document.createElement(tag);
  if (attrs) {
    for (const [k, v] of Object.entries(attrs)) {
      if (v === undefined || v === null || v === false) continue;
      if (k === 'className') {
        node.className = v;
      } else if (k === 'text') {
        node.textContent = String(v);
      } else if (k === 'dataset') {
        for (const [dk, dv] of Object.entries(v)) {
          node.dataset[dk] = dv;
        }
      } else if (k.startsWith('on') && typeof v === 'function') {
        node.addEventListener(k.slice(2).toLowerCase(), v);
      } else if (v === true) {
        node.setAttribute(k, '');
      } else {
        node.setAttribute(k, String(v));
      }
    }
  }
  for (const child of children) {
    if (child === null || child === undefined || child === false) continue;
    if (typeof child === 'string' || typeof child === 'number') {
      node.appendChild(document.createTextNode(String(child)));
    } else {
      node.appendChild(child);
    }
  }
  return node;
}

function createCategoryBadge(categoryKey) {
  const label = (curriculum && curriculum.categories && curriculum.categories[categoryKey]) || categoryKey;
  const cls = KNOWN_CATEGORIES.includes(categoryKey) ? `badge badge-${categoryKey}` : 'badge badge-coding';
  return el('span', { className: cls, text: label });
}

function updateHeaderUI() {
  const course = getCourseConfig();
  const titleEl = document.querySelector('.brand-title');
  if (titleEl) {
    titleEl.textContent = course.label;
  }
}

function createCourseSwitcher() {
  const wrap = el('div', { className: 'course-switcher-block' });
  const group = el('div', {
    className: 'course-switcher',
    role: 'group',
    'aria-label': '講座を選択',
  });
  const errorMsg = el('p', {
    className: 'course-switch-error',
    role: 'alert',
    hidden: true,
  });

  const buttons = [];
  for (const [courseId, info] of Object.entries(COURSES)) {
    const isActive = courseId === activeCourseId;
    const btn = el('button', {
      type: 'button',
      className: isActive ? 'course-switch-btn is-active' : 'course-switch-btn',
      'aria-pressed': isActive ? 'true' : 'false',
      disabled: isSwitchingCourse,
      text: info.label,
      onClick: async () => {
        if (courseId === activeCourseId || isSwitchingCourse) return;
        errorMsg.hidden = true;
        buttons.forEach((b) => {
          b.disabled = true;
        });
        try {
          await switchCourse(courseId);
        } catch {
          errorMsg.textContent = '講座データを読み込めませんでした。通信状況を確認して再度お試しください。';
          errorMsg.hidden = false;
          buttons.forEach((b) => {
            b.disabled = false;
          });
        }
      },
    });
    buttons.push(btn);
    group.appendChild(btn);
  }

  wrap.appendChild(group);
  wrap.appendChild(errorMsg);
  return wrap;
}

function updateNavUI(activeRoute) {
  const reviewCount = curriculum ? getWrongReviewItems(curriculum, progress).length : 0;
  const badge = document.getElementById('nav-review-badge');
  if (badge) {
    if (reviewCount > 0) {
      badge.textContent = reviewCount > 99 ? '99+' : String(reviewCount);
      badge.hidden = false;
    } else {
      badge.hidden = true;
    }
  }

  document.querySelectorAll('.bottom-nav .nav-item').forEach((link) => {
    const isCurrent = link.dataset.route === activeRoute;
    if (isCurrent) {
      link.setAttribute('aria-current', 'page');
      link.classList.add('is-active');
    } else {
      link.removeAttribute('aria-current');
      link.classList.remove('is-active');
    }
  });
}

// ---------- Views ----------

function renderHome(container) {
  const course = getCourseConfig();
  document.title = `ホーム | ${course.label}`;
  updateNavUI('home');

  const totalLessons = curriculum.days.length;
  const completedCount = curriculum.days.filter((d) => Boolean(progress.completed[String(d.day)])).length;
  const { streak, studiedToday } = calculateStreak(progress);
  const nextLesson = curriculum.days.find((d) => !progress.completed[String(d.day)]);
  const reviewItems = getWrongReviewItems(curriculum, progress);
  const catStats = getCategoryStats(curriculum, progress);

  const frag = document.createDocumentFragment();

  // Course switcher
  frag.appendChild(
    el(
      'section',
      { className: 'course-switcher-section', 'aria-label': '講座の切り替え' },
      createCourseSwitcher()
    )
  );

  // Streak strip
  const streakCard = el(
    'section',
    { className: 'streak-bar', 'aria-label': '連続学習記録' },
    el(
      'div',
      { className: 'streak-count' },
      el('span', { className: 'streak-flame', 'aria-hidden': 'true', text: '🔥' }),
      el('strong', { text: `${streak}日連続` })
    ),
    studiedToday
      ? el('span', { className: 'today-done-pill', text: '今日はもう完了！' })
      : el('span', { className: 'today-hint', text: '1日15分で少しずつ' })
  );
  frag.appendChild(streakCard);

  // Today's lesson card
  if (nextLesson) {
    const hero = el(
      'section',
      { className: 'card hero-card' },
      el('p', { className: 'section-eyebrow', text: '今日のレッスン' }),
      el(
        'div',
        { className: 'meta-row' },
        el('span', { className: 'day-chip', text: `Day ${nextLesson.day} / ${totalLessons}` }),
        createCategoryBadge(nextLesson.category),
        el('span', { className: 'minutes-chip', text: `約${nextLesson.minutes}分` })
      ),
      el('h1', { className: 'hero-title', text: nextLesson.title }),
      el('p', { className: 'hero-goal', text: nextLesson.goal }),
      el('a', {
        href: `#/day/${nextLesson.day}`,
        className: 'btn btn-primary btn-block',
        text: 'はじめる',
      })
    );
    frag.appendChild(hero);
  } else {
    const congrats = el(
      'section',
      { className: 'card hero-card hero-complete' },
      el('p', { className: 'section-eyebrow', text: '全レッスン完了' }),
      el('h1', { className: 'hero-title', text: `おめでとうございます！全${totalLessons}レッスンを完走しました` }),
      el('p', {
        className: 'hero-goal',
        text: 'いつでも好きなレッスンを開き直して復習できます。間違えた問題があれば復習ページも活用してください。',
      }),
      el('a', {
        href: '#/list',
        className: 'btn btn-primary btn-block',
        text: 'レッスン一覧を見る',
      })
    );
    frag.appendChild(congrats);
  }

  // botter講座カード: cs15講座かつ今日のレッスンがbotter以外のとき、botter講座の次の回へ入れる
  if (activeCourseId === 'cs15') {
    const botterNext = curriculum.days.find((d) => d.category === 'botter' && !progress.completed[String(d.day)]);
    const botterTotal = curriculum.days.filter((d) => d.category === 'botter').length;
    if (botterNext && nextLesson && nextLesson.category !== 'botter') {
      const botterDone = botterTotal - curriculum.days.filter((d) => d.category === 'botter' && !progress.completed[String(d.day)]).length;
      frag.appendChild(
        el(
          'section',
          { className: 'card' },
          el('p', { className: 'section-eyebrow', text: 'botter講座（トレードbot）' }),
          el(
            'div',
            { className: 'meta-row' },
            el('span', { className: 'day-chip', text: `Day ${botterNext.day}` }),
            createCategoryBadge(botterNext.category),
            el('span', { className: 'minutes-chip', text: `${botterDone} / ${botterTotal} 完了` })
          ),
          el('h2', { className: 'card-title', text: botterNext.title }),
          el('p', { className: 'hero-goal', text: botterNext.goal }),
          el('a', { href: `#/day/${botterNext.day}`, className: 'btn btn-primary btn-block', text: 'botter講座を進める' })
        )
      );
    }
  }

  // Progress card
  const catGrid = el('div', { className: 'cat-counters' });
  for (const stat of catStats) {
    const dotCls = KNOWN_CATEGORIES.includes(stat.key) ? `cat-dot cat-dot-${stat.key}` : 'cat-dot cat-dot-coding';
    catGrid.appendChild(
      el(
        'div',
        { className: 'cat-counter' },
        el('span', { className: dotCls, 'aria-hidden': 'true' }),
        el('span', { className: 'cat-counter-label', text: stat.label }),
        el('strong', { className: 'cat-counter-val', text: `${stat.completed} / ${stat.total}` })
      )
    );
  }

  const progressCard = el(
    'section',
    { className: 'card progress-card' },
    el(
      'div',
      { className: 'progress-header' },
      el('h2', { className: 'card-title', text: '学習の進み具合' }),
      el('strong', { className: 'progress-ratio', text: `${completedCount} / ${totalLessons}` })
    ),
    el('progress', {
      className: 'progress-bar',
      value: completedCount,
      max: totalLessons,
      'aria-label': `全${totalLessons}レッスン中 ${completedCount}レッスン完了`,
    }),
    catGrid
  );
  frag.appendChild(progressCard);

  // Quick links
  const linksSection = el(
    'section',
    { className: 'home-links', 'aria-label': 'メニュー' },
    el(
      'a',
      { href: '#/list', className: 'link-card' },
      el('span', { className: 'link-card-title', text: 'レッスン一覧' }),
      el('span', { className: 'link-card-meta', text: `全${totalLessons}回` })
    ),
    el(
      'a',
      { href: '#/review', className: 'link-card' },
      el('span', { className: 'link-card-title', text: '間違えた問題の復習' }),
      el('span', {
        className: reviewItems.length > 0 ? 'link-card-meta meta-alert' : 'link-card-meta',
        text: `${reviewItems.length}問`,
      })
    ),
    el(
      'a',
      { href: '#/settings', className: 'link-card' },
      el('span', { className: 'link-card-title', text: '設定・バックアップ' }),
      el('span', { className: 'link-card-meta', text: '保存 / 復元' })
    )
  );
  frag.appendChild(linksSection);

  container.replaceChildren(frag);
}

function renderLesson(container, dayNum) {
  const courseId = activeCourseId;
  const course = getCourseConfig(courseId);
  const day = curriculum.days.find((d) => d.day === dayNum);
  if (!day) {
    document.title = `レッスンが見つかりません | ${course.label}`;
    updateNavUI('');
    container.replaceChildren(
      el(
        'section',
        { className: 'card status-box' },
        el('h1', { text: 'レッスンが見つかりません' }),
        el('p', { text: `Day ${dayNum} は存在しません。一覧からレッスンを選んでください。` }),
        el('a', { href: '#/list', className: 'btn btn-primary', text: 'レッスン一覧へ' })
      )
    );
    return;
  }

  document.title = `Day ${day.day}: ${day.title} | ${course.label}`;
  updateNavUI('');

  const totalLessons = curriculum.days.length;
  const completedDate = progress.completed[String(day.day)];
  const frag = document.createDocumentFragment();

  // Header
  const headerMeta = el(
    'div',
    { className: 'meta-row' },
    el('span', { className: 'day-chip', text: `Day ${day.day} / ${totalLessons}` }),
    createCategoryBadge(day.category),
    el('span', { className: 'minutes-chip', text: `約${day.minutes}分` })
  );
  const completedBadge = el('span', {
    className: 'completed-pill',
    text: completedDate ? `✓ 完了済み（${completedDate}）` : '',
    hidden: !completedDate,
  });
  headerMeta.appendChild(completedBadge);

  frag.appendChild(
    el(
      'header',
      { className: 'lesson-header' },
      headerMeta,
      el('h1', { className: 'lesson-title', text: day.title })
    )
  );

  // Goal box
  frag.appendChild(
    el(
      'section',
      { className: 'goal-box' },
      el('h2', { className: 'goal-title', text: '今日のゴール' }),
      el('p', { text: day.goal })
    )
  );

  // Body (Markdown)
  const bodySection = el('article', { className: 'lesson-body' });
  bodySection.appendChild(renderMarkdown(day.body));
  frag.appendChild(bodySection);

  // Terms
  if (Array.isArray(day.terms) && day.terms.length > 0) {
    const dl = el('dl', { className: 'terms-list' });
    for (const item of day.terms) {
      dl.appendChild(el('dt', { text: item.term }));
      dl.appendChild(el('dd', { text: item.definition }));
    }
    frag.appendChild(
      el(
        'section',
        { className: 'card terms-section' },
        el('h2', { className: 'section-heading', text: 'この回の用語' }),
        dl
      )
    );
  }

  // Mini task
  if (day.task) {
    const stepsList = el('ol', { className: 'task-steps' });
    for (const step of day.task.steps || []) {
      stepsList.appendChild(el('li', { text: step }));
    }
    const taskCard = el(
      'section',
      { className: 'card task-card' },
      el('p', { className: 'section-eyebrow', text: 'ミニ課題' }),
      el('h2', { className: 'section-heading', text: day.task.title }),
      stepsList
    );
    if (day.task.safety_note) {
      const noteLabel =
        typeof curriculum.task_note_label === 'string' && curriculum.task_note_label.trim()
          ? curriculum.task_note_label
          : '⚠️ 安全メモ';
      taskCard.appendChild(
        el(
          'div',
          { className: 'safety-note', role: 'note' },
          el('p', { className: 'safety-note-title', text: noteLabel }),
          el('p', { text: day.task.safety_note })
        )
      );
    }
    frag.appendChild(taskCard);
  }

  // Quiz section
  const quizSection = el(
    'section',
    { className: 'card quiz-section' },
    el('h2', { className: 'section-heading', text: `確認クイズ（全${day.quiz.length}問）` }),
    el('p', { className: 'quiz-intro', text: '4つの選択肢から1つタップしてください。間違えてもそのまま完了できます。' })
  );

  const quizResults = new Map(); // qIndex -> boolean
  const summaryBox = el('div', {
    className: 'quiz-summary',
    'aria-live': 'polite',
    hidden: true,
  });

  const nextDayObj = curriculum.days.find((d) => d.day === day.day + 1);

  const handleCompleteLesson = () => {
    if (courseId !== activeCourseId) return;
    const today = getLocalDateString();
    progress.completed[String(day.day)] = today;
    if (!progress.studyDays.includes(today)) {
      progress.studyDays.push(today);
      progress.studyDays.sort();
    }
    saveProgress(courseId, progress);
    updateNavUI('');

    completedBadge.textContent = `✓ 完了済み（${today}）`;
    completedBadge.hidden = false;

    const actionRow = el(
      'div',
      { className: 'summary-actions' },
      nextDayObj
        ? el('a', {
            href: `#/day/${nextDayObj.day}`,
            className: 'btn btn-primary',
            text: `次のレッスンへ（Day ${nextDayObj.day}）`,
          })
        : null,
      el('a', { href: '#/', className: 'btn btn-secondary', text: 'ホームに戻る' })
    );

    const scoreText = `${day.quiz.length}問中 ${countCorrect(quizResults)}問正解`;
    summaryBox.replaceChildren(
      el('p', { className: 'summary-score', text: scoreText }),
      el('p', { className: 'summary-done-msg', text: 'レッスン完了を記録しました！お疲れさまでした。' }),
      actionRow
    );
  };

  day.quiz.forEach((q, qIndex) => {
    const qCard = el('div', { className: 'quiz-item' });
    qCard.appendChild(el('h3', { className: 'quiz-question', text: `Q${qIndex + 1}. ${q.q}` }));

    const choicesWrap = el('div', { className: 'quiz-choices' });
    const feedback = el('div', { className: 'quiz-feedback', 'aria-live': 'polite', hidden: true });
    const buttons = [];

    q.choices.forEach((choiceText, cIndex) => {
      const btn = el(
        'button',
        {
          type: 'button',
          className: 'choice-btn',
          onClick: () => {
            if (courseId !== activeCourseId || quizResults.has(qIndex)) return;
            const isCorrect = cIndex === q.answer;
            quizResults.set(qIndex, isCorrect);

            buttons.forEach((b, idx) => {
              b.disabled = true;
              if (idx === cIndex) {
                b.classList.add('is-selected', isCorrect ? 'is-correct' : 'is-wrong');
              }
              if (idx === q.answer) {
                b.classList.add('is-correct');
              }
            });

            feedback.className = `quiz-feedback ${isCorrect ? 'feedback-correct' : 'feedback-wrong'}`;
            feedback.replaceChildren(
              el('p', {
                className: 'feedback-verdict',
                text: isCorrect ? '正解！' : `不正解（正解は ${q.answer + 1} 番）`,
              }),
              el('p', { text: q.explanation })
            );
            feedback.hidden = false;

            // Record latest answer
            progress.answers[`${day.day}-${qIndex}`] = {
              correct: isCorrect,
              at: getLocalDateString(),
            };
            saveProgress(courseId, progress);
            updateNavUI('');

            // When all questions are answered, show score and complete button
            if (quizResults.size === day.quiz.length) {
              const score = countCorrect(quizResults);
              summaryBox.replaceChildren(
                el('p', { className: 'summary-score', text: `${day.quiz.length}問中 ${score}問正解` }),
                el('button', {
                  type: 'button',
                  className: 'btn btn-primary btn-block',
                  text: progress.completed[String(day.day)] ? '完了記録を更新する' : 'レッスン完了にする',
                  onClick: handleCompleteLesson,
                })
              );
              summaryBox.hidden = false;
            }
          },
        },
        el('span', { className: 'choice-num', text: String(cIndex + 1) }),
        el('span', { className: 'choice-text', text: choiceText })
      );
      buttons.push(btn);
      choicesWrap.appendChild(btn);
    });

    qCard.appendChild(choicesWrap);
    qCard.appendChild(feedback);
    quizSection.appendChild(qCard);
  });

  quizSection.appendChild(summaryBox);
  frag.appendChild(quizSection);

  // Sources
  if (Array.isArray(day.sources) && day.sources.length > 0) {
    const ul = el('ul', { className: 'sources-list' });
    for (const src of day.sources) {
      const safeHref = sanitizeUrl(src.url);
      const li = el('li');
      if (safeHref) {
        li.appendChild(
          el('a', {
            href: safeHref,
            target: '_blank',
            rel: 'noopener noreferrer',
            text: src.title || safeHref,
          })
        );
      } else {
        li.appendChild(document.createTextNode(src.title || src.url || ''));
      }
      if (src.date) {
        li.appendChild(el('span', { className: 'source-date', text: `（${src.date}）` }));
      }
      ul.appendChild(li);
    }
    frag.appendChild(
      el(
        'section',
        { className: 'card sources-section' },
        el('h2', { className: 'section-heading', text: '出典・参考リンク' }),
        ul
      )
    );
  }

  // Prev / Next lesson pager
  const prevDayObj = curriculum.days.find((d) => d.day === day.day - 1);
  const pager = el(
    'nav',
    { className: 'lesson-pager', 'aria-label': '前後のレッスン' },
    prevDayObj
      ? el('a', { href: `#/day/${prevDayObj.day}`, className: 'btn btn-secondary pager-btn', text: `← Day ${prevDayObj.day}` })
      : el('span', { className: 'pager-spacer' }),
    el('a', { href: '#/list', className: 'btn btn-ghost pager-btn', text: '一覧' }),
    nextDayObj
      ? el('a', { href: `#/day/${nextDayObj.day}`, className: 'btn btn-secondary pager-btn', text: `Day ${nextDayObj.day} →` })
      : el('span', { className: 'pager-spacer' })
  );
  frag.appendChild(pager);

  container.replaceChildren(frag);
}

function countCorrect(resultMap) {
  let count = 0;
  for (const val of resultMap.values()) {
    if (val) count++;
  }
  return count;
}

function renderReview(container) {
  const courseId = activeCourseId;
  const course = getCourseConfig(courseId);
  document.title = `間違えた問題の復習 | ${course.label}`;
  updateNavUI('review');

  const items = getWrongReviewItems(curriculum, progress);
  const frag = document.createDocumentFragment();

  const countStatus = el('p', {
    className: 'page-subtitle',
    'aria-live': 'polite',
    text: items.length > 0 ? `復習待ち：あと ${items.length} 問` : '復習待ちの問題はありません。',
  });

  frag.appendChild(
    el(
      'header',
      { className: 'page-header' },
      el('h1', { className: 'page-title', text: '間違えた問題の復習' }),
      countStatus
    )
  );

  if (items.length === 0) {
    frag.appendChild(
      el(
        'section',
        { className: 'card empty-state' },
        el('p', { className: 'empty-title', text: '間違えた問題はありません！' }),
        el('p', { text: 'レッスン内のクイズで間違えた問題があると、ここに自動で集まります。' }),
        el(
          'div',
          { className: 'empty-actions' },
          el('a', { href: '#/', className: 'btn btn-primary', text: 'ホームに戻る' }),
          el('a', { href: '#/list', className: 'btn btn-secondary', text: 'レッスン一覧へ' })
        )
      )
    );
    container.replaceChildren(frag);
    return;
  }

  // Group by day
  const groups = new Map();
  for (const item of items) {
    if (!groups.has(item.day.day)) {
      groups.set(item.day.day, { day: item.day, items: [] });
    }
    groups.get(item.day.day).items.push(item);
  }

  const allClearedBanner = el(
    'section',
    { className: 'card empty-state', hidden: true },
    el('p', { className: 'empty-title', text: 'すべての復習問題をクリアしました！' }),
    el('p', { text: '間違えた問題はすべて復習リストから外れました。' }),
    el('a', { href: '#/', className: 'btn btn-primary', text: 'ホームに戻る' })
  );

  for (const { day, items: dayItems } of groups.values()) {
    const groupCard = el(
      'section',
      { className: 'card review-group' },
      el(
        'div',
        { className: 'review-group-header' },
        el(
          'div',
          { className: 'meta-row' },
          el('span', { className: 'day-chip', text: `Day ${day.day}` }),
          createCategoryBadge(day.category)
        ),
        el('a', { href: `#/day/${day.day}`, className: 'review-day-link', text: day.title })
      )
    );

    for (const item of dayItems) {
      const q = item.question;
      const qCard = el('div', { className: 'quiz-item' });
      qCard.appendChild(el('h2', { className: 'quiz-question', text: `Q${item.qIndex + 1}. ${q.q}` }));

      const choicesWrap = el('div', { className: 'quiz-choices' });
      const feedback = el('div', { className: 'quiz-feedback', 'aria-live': 'polite', hidden: true });
      const buttons = [];
      let answered = false;

      q.choices.forEach((choiceText, cIndex) => {
        const btn = el(
          'button',
          {
            type: 'button',
            className: 'choice-btn',
            onClick: () => {
              if (courseId !== activeCourseId || answered) return;
              answered = true;
              const isCorrect = cIndex === q.answer;

              buttons.forEach((b, idx) => {
                b.disabled = true;
                if (idx === cIndex) {
                  b.classList.add('is-selected', isCorrect ? 'is-correct' : 'is-wrong');
                }
                if (idx === q.answer) {
                  b.classList.add('is-correct');
                }
              });

              progress.answers[item.key] = {
                correct: isCorrect,
                at: getLocalDateString(),
              };
              saveProgress(courseId, progress);
              updateNavUI('review');

              const remaining = getWrongReviewItems(curriculum, progress).length;
              countStatus.textContent =
                remaining > 0 ? `復習待ち：あと ${remaining} 問` : '復習待ちの問題はすべてクリアしました！';

              if (isCorrect) {
                qCard.classList.add('is-resolved');
                feedback.className = 'quiz-feedback feedback-correct';
                feedback.replaceChildren(
                  el('p', { className: 'feedback-verdict', text: '正解！復習リストから外れました。' }),
                  el('p', { text: q.explanation })
                );
              } else {
                feedback.className = 'quiz-feedback feedback-wrong';
                feedback.replaceChildren(
                  el('p', { className: 'feedback-verdict', text: `不正解（正解は ${q.answer + 1} 番）` }),
                  el('p', { text: q.explanation })
                );
              }
              feedback.hidden = false;

              if (remaining === 0) {
                allClearedBanner.hidden = false;
              }
            },
          },
          el('span', { className: 'choice-num', text: String(cIndex + 1) }),
          el('span', { className: 'choice-text', text: choiceText })
        );
        buttons.push(btn);
        choicesWrap.appendChild(btn);
      });

      qCard.appendChild(choicesWrap);
      qCard.appendChild(feedback);
      groupCard.appendChild(qCard);
    }

    frag.appendChild(groupCard);
  }

  frag.appendChild(allClearedBanner);
  container.replaceChildren(frag);
}

function renderList(container) {
  const course = getCourseConfig();
  document.title = `レッスン一覧 | ${course.label}`;
  updateNavUI('list');

  const catStats = getCategoryStats(curriculum, progress);
  if (currentListFilter !== 'all' && !catStats.some((s) => s.key === currentListFilter)) {
    currentListFilter = 'all';
  }
  const totalLessons = curriculum.days.length;
  const completedCount = curriculum.days.filter((d) => Boolean(progress.completed[String(d.day)])).length;

  const frag = document.createDocumentFragment();
  frag.appendChild(
    el(
      'header',
      { className: 'page-header' },
      el('h1', { className: 'page-title', text: 'レッスン一覧' }),
      el('p', { className: 'page-subtitle', text: `${completedCount} / ${totalLessons} 完了（どの回からでも開けます）` })
    )
  );

  // Filter chips
  const filterBar = el('div', { className: 'filter-chips', role: 'group', 'aria-label': 'カテゴリ絞り込み' });
  const listContainer = el('div', { className: 'lesson-list' });

  const filterDefs = [
    { key: 'all', label: `すべて (${totalLessons})` },
    ...catStats.map((s) => ({
      key: s.key,
      label: `${s.key === 'coding' ? 'コーディング' : s.label} (${s.total})`,
    })),
  ];

  const renderRows = () => {
    const rowFrag = document.createDocumentFragment();
    const filtered =
      currentListFilter === 'all'
        ? curriculum.days
        : curriculum.days.filter((d) => d.category === currentListFilter);

    for (const day of filtered) {
      const isDone = Boolean(progress.completed[String(day.day)]);
      const row = el(
        'a',
        {
          href: `#/day/${day.day}`,
          className: isDone ? 'lesson-row is-completed' : 'lesson-row',
        },
        el('span', { className: 'lesson-row-day', text: `Day ${day.day}` }),
        el(
          'span',
          { className: 'lesson-row-main' },
          el('span', { className: 'lesson-row-title', text: day.title }),
          createCategoryBadge(day.category)
        ),
        el('span', {
          className: isDone ? 'lesson-row-check is-done' : 'lesson-row-check',
          'aria-label': isDone ? '完了済み' : '未完了',
          text: isDone ? '✓' : '',
        })
      );
      rowFrag.appendChild(row);
    }
    listContainer.replaceChildren(rowFrag);
  };

  const chipButtons = [];
  for (const def of filterDefs) {
    const chip = el('button', {
      type: 'button',
      className: currentListFilter === def.key ? 'filter-chip is-selected' : 'filter-chip',
      'aria-pressed': currentListFilter === def.key ? 'true' : 'false',
      text: def.label,
      onClick: () => {
        currentListFilter = def.key;
        chipButtons.forEach(({ key, btn }) => {
          const active = key === currentListFilter;
          btn.classList.toggle('is-selected', active);
          btn.setAttribute('aria-pressed', active ? 'true' : 'false');
        });
        renderRows();
      },
    });
    chipButtons.push({ key: def.key, btn: chip });
    filterBar.appendChild(chip);
  }

  renderRows();
  frag.appendChild(filterBar);
  frag.appendChild(listContainer);
  container.replaceChildren(frag);
}

function renderSettings(container) {
  const courseId = activeCourseId;
  const course = getCourseConfig(courseId);
  const currentCurriculum = curriculum;
  document.title = `設定 | ${course.label}`;
  updateNavUI('settings');

  const totalLessons = currentCurriculum.days.length;
  const completedCount = currentCurriculum.days.filter((d) => Boolean(progress.completed[String(d.day)])).length;
  const answeredCount = Object.keys(progress.answers).length;
  const reviewCount = getWrongReviewItems(currentCurriculum, progress).length;
  const { streak } = calculateStreak(progress);

  const frag = document.createDocumentFragment();
  frag.appendChild(
    el(
      'header',
      { className: 'page-header' },
      el('h1', { className: 'page-title', text: '設定' }),
      el('p', { className: 'page-subtitle', text: '講座の切り替え・学習データの確認・バックアップ・リセットができます。' })
    )
  );

  // Course switcher card
  frag.appendChild(
    el(
      'section',
      { className: 'card' },
      el('h2', { className: 'section-heading', text: '講座の切り替え' }),
      el('p', {
        className: 'settings-note',
        text: '進捗は講座ごとに別々に保存されます。切り替えると選択した講座のホーム画面へ移動します。',
      }),
      createCourseSwitcher()
    )
  );

  // Summary card
  const summaryList = el(
    'dl',
    { className: 'stats-dl' },
    el('dt', { text: '表示中の講座' }),
    el('dd', { text: course.label }),
    el('dt', { text: '完了したレッスン' }),
    el('dd', { text: `${completedCount} / ${totalLessons}` }),
    el('dt', { text: '現在の連続記録' }),
    el('dd', { text: `${streak}日連続` }),
    el('dt', { text: '学習した日数（累計）' }),
    el('dd', { text: `${progress.studyDays.length}日` }),
    el('dt', { text: '回答済みクイズ' }),
    el('dd', { text: `${answeredCount}問（うち復習待ち ${reviewCount}問）` })
  );

  frag.appendChild(
    el(
      'section',
      { className: 'card' },
      el('h2', { className: 'section-heading', text: '保存されている進捗' }),
      summaryList
    )
  );

  // Feedback message box
  const statusMsg = el('p', { className: 'settings-feedback', 'aria-live': 'polite', hidden: true });
  const showStatus = (message, isError = false) => {
    statusMsg.textContent = message;
    statusMsg.className = isError ? 'settings-feedback is-error' : 'settings-feedback is-ok';
    statusMsg.hidden = false;
  };

  // Export handler
  const handleExport = () => {
    if (courseId !== activeCourseId) return;
    try {
      const json = JSON.stringify(progress, null, 2);
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${courseId}-progress-${getLocalDateString()}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      showStatus(`「${course.label}」の進捗データをJSONファイルとして書き出しました。`);
    } catch {
      showStatus('エクスポートに失敗しました。', true);
    }
  };

  // Import handler
  const fileInput = el('input', {
    type: 'file',
    id: 'import-file',
    className: 'visually-hidden',
    accept: 'application/json,.json',
    onChange: async (event) => {
      const file = event.target.files && event.target.files[0];
      event.target.value = '';
      if (!file) return;
      try {
        const text = await file.text();
        if (courseId !== activeCourseId) return;
        const parsed = JSON.parse(text);
        const result = validateProgress(parsed, currentCurriculum);
        if (!result.ok) {
          showStatus(`インポートできませんでした：${result.error}`, true);
          return;
        }
        progress = result.data;
        saveProgress(courseId, progress);
        renderSettings(container);
        const refreshedMsg = container.querySelector('.settings-feedback');
        if (refreshedMsg) {
          refreshedMsg.textContent = `「${course.label}」の進捗データをインポートしました。`;
          refreshedMsg.className = 'settings-feedback is-ok';
          refreshedMsg.hidden = false;
        }
      } catch {
        showStatus('JSONファイルの読み込みまたは解析に失敗しました。', true);
      }
    },
  });

  // Reset handler
  const handleReset = () => {
    if (courseId !== activeCourseId) return;
    const ok = window.confirm(
      `「${course.label}」の保存されている進捗（完了記録・クイズ結果・連続日数）をすべてリセットしますか？この操作は元に戻せません。`
    );
    if (!ok) return;
    progress = createEmptyProgress();
    saveProgress(courseId, progress);
    renderSettings(container);
    const refreshedMsg = container.querySelector('.settings-feedback');
    if (refreshedMsg) {
      refreshedMsg.textContent = `「${course.label}」の進捗データをリセットしました。`;
      refreshedMsg.className = 'settings-feedback is-ok';
      refreshedMsg.hidden = false;
    }
  };

  frag.appendChild(
    el(
      'section',
      { className: 'card settings-actions-card' },
      el('h2', { className: 'section-heading', text: 'データの管理' }),
      el('p', {
        className: 'settings-note',
        text: `表示中の講座（${course.label}）の学習記録のみを対象とします。すべての記録はこのブラウザの localStorage のみに保存され、外部サーバーへの送信はありません。`,
      }),
      el(
        'div',
        { className: 'settings-buttons' },
        el('button', {
          type: 'button',
          className: 'btn btn-secondary btn-block',
          text: '進捗をエクスポート',
          onClick: handleExport,
        }),
        el('button', {
          type: 'button',
          className: 'btn btn-secondary btn-block',
          text: '進捗をインポート',
          onClick: () => fileInput.click(),
        }),
        fileInput,
        el('button', {
          type: 'button',
          className: 'btn btn-danger btn-block',
          text: '進捗をリセット',
          onClick: handleReset,
        })
      ),
      statusMsg
    )
  );

  // Version info
  frag.appendChild(
    el(
      'section',
      { className: 'card' },
      el('h2', { className: 'section-heading', text: 'アプリ情報' }),
      el(
        'dl',
        { className: 'stats-dl' },
        el('dt', { text: 'アプリバージョン' }),
        el('dd', { text: `v${APP_VERSION}` }),
        el('dt', { text: 'カリキュラム版' }),
        el('dd', { text: curriculum.version || '不明' }),
        el('dt', { text: '収録レッスン数' }),
        el('dd', { text: `${totalLessons}レッスン` })
      )
    )
  );

  container.replaceChildren(frag);
}

// ---------- Router ----------

function parseHash() {
  const raw = window.location.hash || '#/';
  const path = raw.startsWith('#') ? raw.slice(1) : raw;
  const normalized = path.startsWith('/') ? path : `/${path}`;

  if (normalized === '/' || normalized === '') {
    return { route: 'home' };
  }
  const dayMatch = /^\/day\/(\d+)$/.exec(normalized);
  if (dayMatch) {
    return { route: 'day', day: Number(dayMatch[1]) };
  }
  if (normalized === '/review') {
    return { route: 'review' };
  }
  if (normalized === '/list') {
    return { route: 'list' };
  }
  if (normalized === '/settings') {
    return { route: 'settings' };
  }
  return { route: 'notfound' };
}

function renderRoute() {
  const main = document.getElementById('main');
  if (!main || !curriculum) return;

  const parsed = parseHash();
  switch (parsed.route) {
    case 'home':
      renderHome(main);
      break;
    case 'day':
      renderLesson(main, parsed.day);
      break;
    case 'review':
      renderReview(main);
      break;
    case 'list':
      renderList(main);
      break;
    case 'settings':
      renderSettings(main);
      break;
    default:
      renderHome(main);
      break;
  }

  window.scrollTo(0, 0);
}

// ---------- Bootstrap ----------

function renderLoadError(container) {
  document.title = '読み込みエラー | 15分学習';
  container.replaceChildren(
    el(
      'section',
      { className: 'card status-box', role: 'alert' },
      el('h1', { text: 'レッスンデータを読み込めませんでした' }),
      el('p', {
        text: '通信状況を確認するか、ページを再読み込みしてください。オフラインの場合は、一度オンラインで開いてキャッシュする必要があります。',
      }),
      el('button', {
        type: 'button',
        className: 'btn btn-primary',
        text: '再読み込みする',
        onClick: () => initApp(),
      })
    )
  );
}

function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  if (window.location.protocol !== 'https:' && window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1') {
    return;
  }

  let reloading = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (reloading) return;
    reloading = true;
    window.location.reload();
  });

  navigator.serviceWorker
    .register('./sw.js', { scope: './', updateViaCache: 'none' })
    .then((reg) => {
      const checkUpdate = () => {
        reg.update().catch(() => {});
      };
      checkUpdate();
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') checkUpdate();
      });
    })
    .catch(() => {
      // Ignore SW registration failure so the app still runs cleanly
    });
}

export async function loadCourse(courseId, { persistSelection = false, navigateHome = false } = {}) {
  const targetId = isValidCourseId(courseId) ? courseId : DEFAULT_COURSE_ID;
  const course = COURSES[targetId];
  const seq = ++courseLoadSeq;
  isSwitchingCourse = true;

  try {
    const res = await fetch(course.dataUrl);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (!data || !Array.isArray(data.days)) {
      throw new Error('Invalid curriculum format');
    }
    if (seq !== courseLoadSeq) return false;

    const nextProgress = loadProgress(targetId, data);
    activeCourseId = targetId;
    curriculum = data;
    progress = nextProgress;
    currentListFilter = 'all';
    isSwitchingCourse = false;

    if (persistSelection) {
      saveActiveCourseId(targetId);
    }

    updateHeaderUI();

    if (navigateHome && window.location.hash !== '#/') {
      window.location.hash = '#/';
    }
    renderRoute();
    return true;
  } finally {
    if (seq === courseLoadSeq) {
      isSwitchingCourse = false;
    }
  }
}

export async function switchCourse(courseId) {
  return loadCourse(courseId, { persistSelection: true, navigateHome: true });
}

export async function initApp() {
  const main = document.getElementById('main');
  if (!main) return;

  const initialCourseId = getSavedCourseId();
  try {
    await loadCourse(initialCourseId, { persistSelection: false, navigateHome: false });
  } catch {
    renderLoadError(main);
  }
}

if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  window.addEventListener('hashchange', renderRoute);
  window.addEventListener('DOMContentLoaded', () => {
    registerServiceWorker();
    initApp();
  });
}
