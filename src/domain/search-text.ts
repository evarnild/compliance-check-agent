// What is searched and embedded for a section: heading and body together
// (§3 spec, B3). What is returned and cited is the body alone.
// Migration 0003 builds the same string for section.tsv and section.search_md5.
export const searchText = (heading: string, body: string) => `${heading}\n${body}`;
