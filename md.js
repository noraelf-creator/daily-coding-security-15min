// Safe Markdown-to-DOM renderer.
// Builds DOM nodes exclusively via document.createElement / createTextNode / textContent.

/**
 * Validate a URL and allow only http: and https: protocols.
 * Returns normalized href or null if disallowed.
 */
export function sanitizeUrl(rawUrl) {
  if (typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.href;
    }
  } catch {
    return null;
  }
  return null;
}

const FENCE_RE = /^```([a-zA-Z0-9_+-]*)\s*$/;
const HEADING_RE = /^(#{1,4})\s+(.+?)\s*#*$/;
const HR_RE = /^(?:---+|\*\*\*+|___+)\s*$/;
const QUOTE_RE = /^>\s?(.*)$/;
const TABLE_SEP_RE = /^\s*\|?(?:\s*:?-{3,}:?\s*\|)+\s*:?-{3,}:?\s*\|?\s*$/;
const UL_RE = /^(\s*)[-*+]\s+(.*)$/;
const OL_RE = /^(\s*)\d+\.\s+(.*)$/;

function matchListLine(line) {
  const ul = UL_RE.exec(line);
  if (ul) return { type: 'ul', indent: ul[1].length, text: ul[2] };
  const ol = OL_RE.exec(line);
  if (ol) return { type: 'ol', indent: ol[1].length, text: ol[2] };
  return null;
}

function isTableStart(lines, idx) {
  if (idx + 1 >= lines.length) return false;
  const header = lines[idx];
  const sep = lines[idx + 1];
  return header.includes('|') && TABLE_SEP_RE.test(sep);
}

function splitTableRow(line) {
  let s = line.trim();
  if (s.startsWith('|')) s = s.slice(1);
  if (s.endsWith('|')) s = s.slice(0, -1);

  const cells = [];
  let current = '';
  let inCode = false;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (ch === '\\' && i + 1 < s.length && s[i + 1] === '|') {
      current += '|';
      i++;
      continue;
    }
    if (ch === '`') {
      inCode = !inCode;
      current += ch;
      continue;
    }
    if (ch === '|' && !inCode) {
      cells.push(current.trim());
      current = '';
      continue;
    }
    current += ch;
  }
  cells.push(current.trim());
  return cells;
}

function isBlockStarter(lines, idx) {
  const line = lines[idx];
  if (!line.trim()) return true;
  if (FENCE_RE.test(line)) return true;
  if (HEADING_RE.test(line)) return true;
  if (HR_RE.test(line)) return true;
  if (QUOTE_RE.test(line)) return true;
  if (matchListLine(line)) return true;
  if (isTableStart(lines, idx)) return true;
  return false;
}

function isWordChar(ch) {
  return ch !== undefined && /[A-Za-z0-9]/.test(ch);
}

/**
 * Find the matching closing delimiter for ** or __ or * or _.
 */
function findClosingDelimiter(text, start, delim, checkWordBoundary) {
  const len = delim.length;
  for (let i = start; i <= text.length - len; i++) {
    if (text[i] === '\\') {
      i++;
      continue;
    }
    if (text[i] === '`') {
      const endCode = text.indexOf('`', i + 1);
      if (endCode !== -1) {
        i = endCode;
        continue;
      }
    }
    if (text.slice(i, i + len) === delim) {
      // Avoid empty span or trailing space before closing delimiter
      if (i === start) continue;
      if (checkWordBoundary && isWordChar(text[i + len])) continue;
      // For single *, do not match inside **
      if (len === 1 && text[i + 1] === delim) {
        i++;
        continue;
      }
      return i;
    }
  }
  return -1;
}

/**
 * Parse inline Markdown into a DocumentFragment.
 */
export function renderInline(text, doc = document, allowLinks = true) {
  const frag = doc.createDocumentFragment();
  if (!text) return frag;

  let buf = '';
  const flush = () => {
    if (buf) {
      frag.appendChild(doc.createTextNode(buf));
      buf = '';
    }
  };

  let i = 0;
  while (i < text.length) {
    const ch = text[i];

    // Backslash escape for punctuation
    if (ch === '\\' && i + 1 < text.length && /[\\`*_{}[\]()#+\-.!|]/.test(text[i + 1])) {
      buf += text[i + 1];
      i += 2;
      continue;
    }

    // Inline code: `...`
    if (ch === '`') {
      const end = text.indexOf('`', i + 1);
      if (end > i + 1) {
        flush();
        const code = doc.createElement('code');
        code.textContent = text.slice(i + 1, end);
        frag.appendChild(code);
        i = end + 1;
        continue;
      }
    }

    // Link: [label](url)
    if (ch === '[' && allowLinks) {
      const closeBracket = text.indexOf(']', i + 1);
      if (closeBracket > i + 1 && text[closeBracket + 1] === '(') {
        // Find matching closing paren (handle simple nested parens in URLs like Wikipedia/MDN)
        let depth = 0;
        let closeParen = -1;
        for (let j = closeBracket + 2; j < text.length; j++) {
          if (text[j] === '(') depth++;
          else if (text[j] === ')') {
            if (depth === 0) {
              closeParen = j;
              break;
            }
            depth--;
          }
        }
        if (closeParen !== -1) {
          const label = text.slice(i + 1, closeBracket);
          const rawUrl = text.slice(closeBracket + 2, closeParen);
          const safeHref = sanitizeUrl(rawUrl);
          flush();
          if (safeHref) {
            const a = doc.createElement('a');
            a.href = safeHref;
            a.target = '_blank';
            a.rel = 'noopener noreferrer';
            a.appendChild(renderInline(label, doc, false));
            frag.appendChild(a);
          } else {
            // Disallowed URL protocol: render link label as plain text
            frag.appendChild(doc.createTextNode(label));
          }
          i = closeParen + 1;
          continue;
        }
      }
    }

    // Bold: **...**
    if (ch === '*' && text[i + 1] === '*') {
      const end = findClosingDelimiter(text, i + 2, '**', false);
      if (end !== -1) {
        flush();
        const strong = doc.createElement('strong');
        strong.appendChild(renderInline(text.slice(i + 2, end), doc, allowLinks));
        frag.appendChild(strong);
        i = end + 2;
        continue;
      }
    }

    // Bold: __...__ (avoid intra-word underscores)
    if (ch === '_' && text[i + 1] === '_' && !isWordChar(text[i - 1])) {
      const end = findClosingDelimiter(text, i + 2, '__', true);
      if (end !== -1) {
        flush();
        const strong = doc.createElement('strong');
        strong.appendChild(renderInline(text.slice(i + 2, end), doc, allowLinks));
        frag.appendChild(strong);
        i = end + 2;
        continue;
      }
    }

    // Italic: *...*
    if (ch === '*' && text[i + 1] !== '*' && text[i + 1] !== ' ') {
      const end = findClosingDelimiter(text, i + 1, '*', false);
      if (end !== -1) {
        flush();
        const em = doc.createElement('em');
        em.appendChild(renderInline(text.slice(i + 1, end), doc, allowLinks));
        frag.appendChild(em);
        i = end + 1;
        continue;
      }
    }

    // Italic: _..._ (avoid intra-word underscores such as service_role)
    if (ch === '_' && text[i + 1] !== '_' && text[i + 1] !== ' ' && !isWordChar(text[i - 1])) {
      const end = findClosingDelimiter(text, i + 1, '_', true);
      if (end !== -1) {
        flush();
        const em = doc.createElement('em');
        em.appendChild(renderInline(text.slice(i + 1, end), doc, allowLinks));
        frag.appendChild(em);
        i = end + 1;
        continue;
      }
    }

    buf += ch;
    i++;
  }

  flush();
  return frag;
}

/**
 * Render a Markdown string into a DocumentFragment safely.
 */
export function renderMarkdown(source, doc = document) {
  const frag = doc.createDocumentFragment();
  if (typeof source !== 'string' || !source.trim()) return frag;

  const lines = source.replace(/\r\n?/g, '\n').split('\n');
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    // Skip blank lines
    if (!line.trim()) {
      i++;
      continue;
    }

    // Fenced code block
    const fenceMatch = FENCE_RE.exec(line);
    if (fenceMatch) {
      const lang = fenceMatch[1];
      const codeLines = [];
      i++;
      while (i < lines.length && !/^```\s*$/.test(lines[i])) {
        codeLines.push(lines[i]);
        i++;
      }
      if (i < lines.length) i++; // consume closing fence

      const wrapper = doc.createElement('div');
      wrapper.className = 'code-block';
      if (lang) {
        const label = doc.createElement('div');
        label.className = 'code-lang';
        label.textContent = lang;
        wrapper.appendChild(label);
      }
      const pre = doc.createElement('pre');
      const code = doc.createElement('code');
      code.textContent = codeLines.join('\n');
      pre.appendChild(code);
      wrapper.appendChild(pre);
      frag.appendChild(wrapper);
      continue;
    }

    // Heading (#..####)
    const headingMatch = HEADING_RE.exec(line);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const h = doc.createElement(`h${level}`);
      h.appendChild(renderInline(headingMatch[2], doc));
      frag.appendChild(h);
      i++;
      continue;
    }

    // Horizontal rule
    if (HR_RE.test(line)) {
      frag.appendChild(doc.createElement('hr'));
      i++;
      continue;
    }

    // Blockquote
    if (QUOTE_RE.test(line)) {
      const quoteLines = [];
      while (i < lines.length && QUOTE_RE.test(lines[i])) {
        quoteLines.push(QUOTE_RE.exec(lines[i])[1]);
        i++;
      }
      const bq = doc.createElement('blockquote');
      bq.appendChild(renderMarkdown(quoteLines.join('\n'), doc));
      frag.appendChild(bq);
      continue;
    }

    // Simple pipe table
    if (isTableStart(lines, i)) {
      const headerCells = splitTableRow(lines[i]);
      i += 2; // skip header + separator
      const bodyRows = [];
      while (i < lines.length && lines[i].trim() && lines[i].includes('|')) {
        bodyRows.push(splitTableRow(lines[i]));
        i++;
      }

      const wrap = doc.createElement('div');
      wrap.className = 'table-wrap';
      const table = doc.createElement('table');

      const thead = doc.createElement('thead');
      const headTr = doc.createElement('tr');
      for (const cell of headerCells) {
        const th = doc.createElement('th');
        th.scope = 'col';
        th.appendChild(renderInline(cell, doc));
        headTr.appendChild(th);
      }
      thead.appendChild(headTr);
      table.appendChild(thead);

      if (bodyRows.length > 0) {
        const tbody = doc.createElement('tbody');
        for (const row of bodyRows) {
          const tr = doc.createElement('tr');
          const colCount = Math.max(headerCells.length, row.length);
          for (let c = 0; c < colCount; c++) {
            const td = doc.createElement('td');
            td.appendChild(renderInline(row[c] ?? '', doc));
            tr.appendChild(td);
          }
          tbody.appendChild(tr);
        }
        table.appendChild(tbody);
      }

      wrap.appendChild(table);
      frag.appendChild(wrap);
      continue;
    }

    // Lists (unordered and ordered, with one nesting level)
    const firstItem = matchListLine(line);
    if (firstItem) {
      const baseIndent = firstItem.indent;
      const listType = firstItem.type;
      const listEl = doc.createElement(listType);
      let lastLi = null;
      let subListEl = null;
      let subListType = null;

      while (i < lines.length) {
        const m = matchListLine(lines[i]);
        if (!m) break;

        if (m.indent > baseIndent && lastLi) {
          // One level of nesting
          if (!subListEl || subListType !== m.type) {
            subListEl = doc.createElement(m.type);
            subListType = m.type;
            lastLi.appendChild(subListEl);
          }
          const subLi = doc.createElement('li');
          subLi.appendChild(renderInline(m.text, doc));
          subListEl.appendChild(subLi);
          i++;
        } else if (m.indent <= baseIndent && m.type === listType) {
          const li = doc.createElement('li');
          li.appendChild(renderInline(m.text, doc));
          listEl.appendChild(li);
          lastLi = li;
          subListEl = null;
          subListType = null;
          i++;
        } else {
          // Different list type at root level
          break;
        }
      }

      frag.appendChild(listEl);
      continue;
    }

    // Paragraph
    const paraLines = [];
    while (i < lines.length && !isBlockStarter(lines, i)) {
      paraLines.push(lines[i]);
      i++;
    }
    if (paraLines.length > 0) {
      const p = doc.createElement('p');
      for (let idx = 0; idx < paraLines.length; idx++) {
        if (idx > 0) p.appendChild(doc.createElement('br'));
        p.appendChild(renderInline(paraLines[idx], doc));
      }
      frag.appendChild(p);
    } else {
      // Safety fallback to prevent infinite loop
      i++;
    }
  }

  return frag;
}
