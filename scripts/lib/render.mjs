const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
export const html = (strings, ...values) =>
  strings.reduce((out, str, i) => out + str + (values[i - 1 + 1] !== undefined && i < strings.length ? '' : ''), '') +
  '';
// Simple tag: mark a value as already-safe HTML.
export class Raw {
  constructor(s) { this.s = s; }
}
export const raw = (s) => new Raw(s);
export function h(strings, ...values) {
  let out = strings[0];
  values.forEach((v, i) => {
    out += v instanceof Raw ? v.s : Array.isArray(v) ? v.map((x) => (x instanceof Raw ? x.s : esc(x))).join('') : esc(v);
    out += strings[i + 1];
  });
  return raw(out);
}

export function diffLines(text) {
  return text
    .split('\n')
    .filter((l) => !l.startsWith('diff --git') && !l.startsWith('index ') && !/^(commit |Author:|Date:)/.test(l))
    .map((l) => {
      const cls = l.startsWith('+') && !l.startsWith('+++') ? 'diff-add' : l.startsWith('-') && !l.startsWith('---') ? 'diff-del' : 'diff-ctx';
      return h`<span class="${cls}">${l}</span>`;
    })
    .reduce((a, b) => h`${a}${raw('\n')}${b}`);
}
