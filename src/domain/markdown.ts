// Splits a document into its title, version and sections: `# Title`, a
// `Version: x.y` line, then `##` sections (§2 spec, B2).

export interface Section {
  heading: string;
  /** The text below the heading, lines joined with LF, without outer blank lines. */
  text: string;
}

export interface ParsedDocument {
  title: string | null;
  version: string | null;
  sections: Section[];
  problems: string[];
}

const HEADING = /^ {0,3}(#{1,6})(?:[ \t]+(.*))?$/;
/** A heading typed without its space: it would pass as text of the section before. */
const UNSPACED = /^ {0,3}#{1,6}(?=[^#\s])/;

export function parseDocument(source: string): ParsedDocument {
  const lines = source.replace(/^\uFEFF/, '').split(/\r?\n/);
  const problems: string[] = [];
  let at = 0;
  const skipBlank = () => {
    while (at < lines.length && !lines[at]!.trim()) at++;
  };

  skipBlank();
  const title = /^# +(.*\S)\s*$/.exec(lines[at] ?? '')?.[1] ?? null;
  if (title === null) problems.push('no "# Title" line at the start');
  else at++;
  skipBlank();
  const version = /^Version: +(\d+\.\d+)\s*$/.exec(lines[at] ?? '')?.[1] ?? null;
  if (version === null) problems.push('no "Version: x.y" line under the title');
  else at++;

  const found: { heading: string; lines: string[] }[] = [];
  for (; at < lines.length; at++) {
    const line = lines[at]!;
    const match = HEADING.exec(line);
    const where = `line ${at + 1}`;
    if (match?.[1] === '##') {
      const heading = (match[2] ?? '').trim();
      if (!heading) problems.push(`${where}: a heading without text`);
      else if (found.some((s) => s.heading === heading)) problems.push(`${where}: the heading "${heading}" repeats`);
      found.push({ heading, lines: [] });
    } else if (match) {
      problems.push(`${where}: only "##" headings may follow the title`);
    } else if (UNSPACED.test(line)) {
      problems.push(`${where}: a heading needs a space after its "#"`);
    } else if (found.length) {
      found.at(-1)!.lines.push(line);
    } else if (line.trim()) {
      problems.push(`${where}: text before the first section`);
    }
  }
  const sections = found.map((s) => ({ heading: s.heading, text: s.lines.join('\n').trim() }));
  return { title, version, sections, problems };
}
