import type { Change } from './merge.ts';

export interface Entry {
  id: string;
  name: string;
  url: string;
  changes: Change[];
  problems: string[];
  error?: string;
}

/** Page text is untrusted. As inline code it cannot add links, images or mentions to the pull request. */
const code = (text: string) => `\`${text.replace(/[`\r\n]+/g, ' ').trim() || '(none)'}\``;
const plain = (text: string) => text.replace(/[\r\n]+/g, ' ').replace(/[\\`*_{}[\]<>()#+!|@~]/g, '\\$&').replaceAll('\\@', '@\u200b');

export function renderReport(entries: readonly Entry[], confirmed: number): string {
  const changed = entries.filter((entry) => entry.changes.length > 0);
  const doubtful = entries.filter((entry) => entry.problems.length > 0);
  const failed = entries.filter((entry) => entry.error);
  const out = ['Dates found on official pages. Compare each one with its source before merging.', ''];

  out.push(`## Changed (${changed.length})`, '');
  for (const { name, url, changes } of changed) {
    out.push(`### ${plain(name)}`, `Source: ${url}`, '');
    for (const { kind, entry } of changes) {
      out.push(`- **${kind === 'added' ? 'New' : 'Removed'}:** ${entry.type}, ${entry.date ?? 'no exact date'}, ${plain(entry.label)}`);
      if (kind === 'added') out.push(`  - Page says: ${code(entry.quote)}`);
      if (kind === 'added' && entry.note) out.push(`  - Note: ${plain(entry.note)}`);
    }
    out.push('');
  }
  if (doubtful.length) {
    out.push(`## Rejected or doubtful (${doubtful.length})`, '');
    for (const { name, url, problems } of doubtful) {
      out.push(`- ${plain(name)}: ${url}`, ...problems.map((problem) => `  - ${code(problem)}`));
    }
    out.push('');
  }
  if (failed.length) {
    out.push(`## Could not be read (${failed.length})`, '', 'These keep their existing details.', '');
    for (const { name, url, error } of failed) out.push(`- ${plain(name)}: ${url}`, `  - ${code(error!)}`);
    out.push('');
  }
  if (confirmed) out.push(`${confirmed} more were checked with no change, and only their "last confirmed" date moved.`, '');
  return out.join('\n');
}
