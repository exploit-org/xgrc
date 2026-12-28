import test from 'node:test';
import assert from 'node:assert/strict';
import { CHECKS } from './support/example/catalog.ts';
import { piecesOf, placesIn, splitShell } from '../src/util/shell.ts';

const commandOf = (id) => CHECKS.find((check) => check.id === id).fixes.find(({ language }) => language === 'SHELL').text;

test('the comments of a real fix are read, and only its two commands are copied', () => {
  const parts = splitShell(commandOf('linux.ssh-hardened'));

  assert.deepEqual(parts.map(({ comments }) => comments), [['Works where sshd_config includes sshd_config.d at its start, as on Debian and Ubuntu'], ['All three have to say no']]);
  assert.match(parts[0].command, /^F=\/etc\/ssh\/sshd_config\.d\/00-keys-only\.conf\nprintf /);
  assert.match(parts[0].command, /\{ sudo systemctl reload ssh \|\| sudo systemctl reload sshd; \}$/, 'Lines of one command stay together');
  assert.match(parts[1].command, /^sudo sshd -T \| grep -Ei '/);
});

test('a here-document of a real fix stays whole', () => {
  const [part, ...others] = splitShell(commandOf('github.review-required'));

  assert.deepEqual(others, []);
  assert.deepEqual(part.comments, ['Adds a ruleset. Those that exist stay as they are']);
  assert.match(part.command, /^gh api --method POST /);
  assert.match(part.command, /<<'JSON'\n\{\n[\s\S]+\n\}\nJSON$/);
  assert.doesNotThrow(() => JSON.parse(/<<'JSON'\n([\s\S]+)\nJSON$/.exec(part.command)[1]));
});

test('no command of the catalog has a comment left in it, and nothing gets lost', () => {
  for (const { id, fixes } of CHECKS)
    for (const { text } of fixes.filter(({ language }) => language === 'SHELL')) {
      const parts = splitShell(text);
      const words = (content) => content.replace(/^\s*#\s?/gm, '').replace(/\s+/g, ' ').trim();

      for (const { command } of parts) assert.doesNotMatch(command, /^\s*#/m, id);

      assert.equal(words(parts.flatMap(({ comments, command }) => [...comments, command]).join('\n')), words(text), id);
    }
});

test('a number sign is a comment only between commands', () => {
  const inside = ["cat <<'EOF' > notes", '# a heading', "it's {", 'EOF'].join('\n');

  assert.deepEqual(splitShell(inside), [{ comments: [], command: inside }]);
  assert.deepEqual(splitShell(`${inside}\n# Next\nls`), [{ comments: [], command: inside }, { comments: ['Next'], command: 'ls' }], 'What stands in the document says nothing about the shell');
  assert.deepEqual(splitShell("echo 'a\n# b\nc'"), [{ comments: [], command: "echo 'a\n# b\nc'" }]);
  assert.deepEqual(splitShell('a &&\n# Why\nb'), [{ comments: ['Why'], command: 'a &&\nb' }], 'A command that is not finished is never cut');
  assert.deepEqual(splitShell('{\n  a\n# Why\n  b\n}'), [{ comments: ['Why'], command: '{\n  a\n  b\n}' }]);
  assert.deepEqual(splitShell('a\nb'), [{ comments: [], command: 'a\nb' }]);
  assert.deepEqual(splitShell('a\n\n# Only words'), [{ comments: [], command: 'a' }, { comments: ['Only words'], command: '' }]);
});

test('a place that needs a value is found, and redirections are none', () => {
  assert.deepEqual(placesIn('aws s3 rm <name of the bucket> --rule <name of the rule> <name of the bucket>'), ['name of the bucket', 'name of the rule']);
  assert.deepEqual(piecesOf('rule <name of the rule>'), [{ text: 'rule ', isPlace: false }, { text: '<name of the rule>', isPlace: true }]);
  assert.deepEqual(placesIn("cat <<'JSON' < in.txt > out.txt"), []);
});
