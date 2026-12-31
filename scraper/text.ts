import { Parser } from 'htmlparser2';

const SKIP = new Set(['script', 'style', 'noscript', 'svg', 'nav', 'footer', 'form', 'iframe', 'template', 'button', 'select']);
const BLOCK = new Set([
  'p', 'div', 'section', 'article', 'main', 'header', 'aside', 'br', 'hr', 'li', 'ul', 'ol', 'dl', 'dt', 'dd',
  'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'table', 'tr', 'blockquote', 'details', 'summary',
]);

/** Readable text of a page, one block per line, without menus, scripts and forms. */
export function htmlToText(html: string): string {
  let out = '';
  let skipping: string | null = null;
  let depth = 0;
  const parser = new Parser({
    onopentagname(name) {
      if (skipping) {
        if (name === skipping) depth += 1;
        return;
      }
      if (SKIP.has(name)) {
        skipping = name;
        depth = 1;
      } else if (BLOCK.has(name)) out += '\n';
      else if (name === 'td' || name === 'th') out += ' | ';
    },
    ontext(text) {
      if (!skipping) out += text.replace(/\s+/g, ' ');
    },
    onclosetag(name) {
      if (skipping) {
        if (name === skipping && --depth === 0) skipping = null;
      } else if (BLOCK.has(name)) out += '\n';
    },
  });
  parser.end(html);
  const lines = out.split('\n').map((line) => line.replace(/\s+/g, ' ').trim());
  return lines.filter((line, i) => line && line !== lines[i - 1]).join('\n');
}

const RELEVANT =
  /deadline|appl(y|ication)|open(s|ing)|clos(e|es|ing)|eligib|national|citizen|countr|tuition|stipend|allowance|cover|fund|ielts|toefl|english|language|interview|result|timeline|\b20[2-3]\d\b|january|february|march|april|\bmay\b|june|july|august|september|october|november|december/i;

/** Cuts long text down to the lines around dates, eligibility and funding. */
export function relevantText(text: string, maxChars: number): string {
  if (text.length <= maxChars) return text;
  const lines = text.split('\n');
  const score = lines.map((line) => {
    if (!RELEVANT.test(line)) return 0;
    const hasDate = /\b\d{1,2}(st|nd|rd|th)?\b/.test(line) && /\b20[2-3]\d\b|january|february|march|april|\bmay\b|june|july|august|september|october|november|december/i.test(line);
    return hasDate ? 3 : /deadline|eligib|national|citizen/i.test(line) ? 2 : 1;
  });
  const keep = new Set<number>([0]);
  let size = lines[0]?.length ?? 0;
  for (const wanted of [3, 2, 1]) {
    for (let i = 0; i < lines.length; i++) {
      if (score[i] !== wanted) continue;
      for (const j of [i, i - 1, i + 1]) {
        const line = lines[j];
        if (line === undefined || keep.has(j) || size + line.length + 1 > maxChars) continue;
        keep.add(j);
        size += line.length + 1;
      }
    }
  }
  return [...keep].sort((a, b) => a - b).map((i) => lines[i]).join('\n');
}
