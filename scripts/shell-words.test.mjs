// How the git guard reads a command's text (§14 B5).
import { describe, it } from 'node:test';
import { each, expect } from './expect.mjs';
import { splitCommands } from './shell-words.mjs';

/** The simple commands as arrays of words. */
const commands = (text, dialect) => splitCommands(text, dialect).items.filter((x) => x.words).map((x) => x.words.map((w) => w.value));

describe('splitting a Bash command', () => {
  each([
    ['a; b && c || d | e & f', [['a'], ['b'], ['c'], ['d'], ['e'], ['f']]],
    ['a x\nb\r\nc', [['a', 'x'], ['b'], ['c']]],
    ['(a); { b; }', [['a'], ['b']]],
    ['git commit -m "a; b && c" \'d | e\'', [['git', 'commit', '-m', 'a; b && c', 'd | e']]],
    ['git \\\n  push a\\ b', [['git', 'push', 'a b']]],
    ['a "say \\"hi\\"" "C:\\Users"', [['a', 'say "hi"', 'C:\\Users']]],
    ["a $'it\\'s' b", [['a', "it's", 'b']]],
    ['x=$(a b)', [['a', 'b'], ['x=$()']]],
    ['echo "v: $(a; b) end"', [['a'], ['b'], ['echo', 'v: $() end']]],
    ['echo `a b`', [['a', 'b'], ['echo', '$()']]],
    ['echo "`a`"', [['a'], ['echo', '$()']]],
    ['a ${X}/y stash@{0} @{u}', [['a', '${X}/y', 'stash@{0}', '@{u}']]],
    ['a 2>&1 >/dev/null b <in 2> "err" &>log c', [['a', 'b', 'c']]],
    ['a # don\'t\nb x#y', [['a'], ['b', 'x#y']]],
    ['cat <<EOF > f\nit\'s git push\n  EOF\nEOF\nb', [['cat'], ['b']]],
    ["cat <<-'E N D'\n\tgit push\n\tE N D\nb", [['cat'], ['b']]],
    ['a <<X <<"Y"\n1\nX\n2\nY\nb', [['a'], ['b']]],
    ['git commit -m "$(cat <<\'EOF\'\nit\'s ) "quoted\nEOF\n)" && b', [['cat'], ['git', 'commit', '-m', '$()'], ['b']]],
    ['x=$(cat <<EOF\ntext\nEOF)\nb', [['cat'], ['x=$()'], ['b']]],
    ['echo $((1<<2))\nb', [['echo', '$()'], ['b']]],
    ['a <<< "git push"', [['a']]],
    ['a -I{} b {} c^{commit} {x}; {\nd; }', [['a', '-I{}', 'b', '{}', 'c^{commit}', '{x}'], ['d']]],
  ])('%j', (text, expected) => {
    const r = splitCommands(text);
    expect(commands(text)).toEqual(expected);
    expect(r.unclosed).toBe(false);
  });

  it('marks a word that has a quoted part', () => {
    const [{ words }] = splitCommands('git -m"x" \'y\' z\\ w').items;
    expect(words.map((w) => w.quoted)).toEqual([false, true, true, false]);
  });

  it('wraps brackets and substitutions in open and close', () => {
    const kinds = splitCommands('(a); $(b)').items.map((x) => (x.open ? '(' : x.close ? ')' : x.words[0].value));
    expect(kinds).toEqual(['(', 'a', ')', '(', 'b', ')', '$()']);
  });

  each([["a 'b"], ['a "b'], ['a $(b'], ['a `b'], ['a "$(b'], ["a $'b"]])('says that %j never closes', (text) => {
    expect(splitCommands(text).unclosed).toBe(true);
  });
});

describe('splitting a PowerShell command', () => {
  each([
    ['a C:\\x\\y; b', [['a', 'C:\\x\\y'], ['b']]],
    ['git `\n push "a`"b" \'it\'\'s\' "say ""hi"""', [['git', 'push', 'a"b', "it's", 'say "hi"']]],
    ['$m = @\'\nit\'s "git push"\n\'@\nb', [['$m', '=', 'it\'s "git push"'], ['b']]],
    ['a <# it\'s\n git push #> b', [['a', 'b']]],
    ['if ($x) {git push}', [['if'], ['$x'], ['git', 'push']]],
    ['"C:\\dir\\" ; b', [['C:\\dir\\'], ['b']]],
  ])('%j', (text, expected) => {
    expect(commands(text, 'powershell')).toEqual(expected);
    expect(splitCommands(text, 'powershell').unclosed).toBe(false);
  });

  each([["a @'\nb"], ['a "b`"']])('says that %j never closes', (text) => {
    expect(splitCommands(text, 'powershell').unclosed).toBe(true);
  });
});
