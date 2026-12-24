// Крошечная разметка для наших же текстов: ## раздел, - пункт, | ячейка | ячейка |, **жирно**, [слова](ссылка).
export type Block = { kind: 'p' | 'li'; text: string } | { kind: 'row'; cells: string[] };
export interface Section { title: string; blocks: Block[] }
export function parse(text: string): Section[] {
  const out: Section[] = [{ title: '', blocks: [] }];
  for (const line of text.split('\n').map((l) => l.trim()).filter(Boolean)) {
    if (line.startsWith('## ')) out.push({ title: line.slice(3), blocks: [] });
    else out.at(-1)!.blocks.push(line.startsWith('- ') ? { kind: 'li', text: line.slice(2) } : line.startsWith('|') ? { kind: 'row', cells: line.split('|').map((c) => c.trim()).filter(Boolean) } : { kind: 'p', text: line });
  }
  return out.filter((s) => s.title || s.blocks.length);
}
export function spans(text: string): { text: string; bold?: boolean; to?: string }[] {
  return text.split(/(\*\*[^*]+\*\*|\[[^\]]+\]\([^)]+\))/).filter(Boolean).map((p) => { const link = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(p); return link ? { text: link[1], to: link[2] } : p.startsWith('**') ? { text: p.slice(2, -2), bold: true } : { text: p }; });
}
