// Redaction (SPEC.md Section 16.2, rule 4, and Milestone 21): what is taken out of a file
// before its text goes into an LLM prompt. The secrets of the fixtures are made up at run
// time by tests/helpers/llm.mjs, so none is stored in the repo.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { createTreeSitterService, grammarFor, planLlmReview, redactFile, redactText, REDACTED, resolveConfig, runReview, SECRET_NAME } from '../dist/index.js';
import { llmProject, SECRETS, SECRET_TEXTS } from './helpers/llm.mjs';

const parser = createTreeSitterService();
const lines = (text) => text.split('\n');

test('TypeScript, Python, Java and a Tier 3 file: every secret is replaced and no line is added or removed', async (t) => {
  const dir = llmProject(t);
  const { config } = resolveConfig({});
  const { report, models } = await runReview({ root: dir, config, git: false, parser });
  const plan = await planLlmReview({ root: dir, config, report, models, parser });
  const sources = Object.fromEntries(plan.entries.map((entry) => [entry.file.path, entry.source]));
  assert.deepEqual(Object.keys(sources).sort(), ['spec/CartSpec.scala', 'src/test/java/shop/LoginTest.java', 'tests/cart.test.ts', 'tests/test_login.py']);
  for (const [file, redacted] of Object.entries(sources)) {
    const original = fs.readFileSync(path.join(dir, file), 'utf8');
    assert.equal(lines(redacted).length, lines(original).length, `${file}: the line count`);
    for (const secret of SECRET_TEXTS) assert.ok(!redacted.includes(secret), `${file} still holds ${secret}`);
    // The fixture does hold secrets, so this is not a test of an empty file.
    assert.ok(SECRET_TEXTS.some((secret) => original.includes(secret)), file);
    // Lines with no secret are the same as in the file, at the same number.
    const kept = lines(original).map((line, index) => [line, lines(redacted)[index]]).filter(([before]) => !SECRET_TEXTS.some((secret) => before.includes(secret)) && !/secret|password|apiKey|session|"""|-----/i.test(before));
    assert.ok(kept.length >= 8 && kept.every(([before, after]) => before === after), file);
  }
  const at = (file, line) => lines(sources[file])[line - 1];
  // TypeScript, through the syntax tree: a declaration, a template string over two lines, object keys, and a string that is a secret by its shape.
  assert.deepEqual([4, 5, 6, 7, 8, 9, 17].map((line) => at('tests/cart.test.ts', line)), [
    'const password = "<redacted>";', 'const apiKey = "<redacted>"', ';', 'const headers = { Authorization: "<redacted>", \'x-session\': "<redacted>" };',
    "const awsKey = '<redacted>';", "const label = 'Total price';", '  login({ user: \'ana\', secret: "<redacted>", mail: \'<redacted>\' });',
  ]);
  // Python: module constants, a private key block over three lines, keyword arguments and dict keys.
  assert.deepEqual([3, 4, 5, 6, 7, 8, 12, 17].map((line) => at('tests/test_login.py', line)), [
    'API_TOKEN = "<redacted>"', 'JWT = "<redacted>"', 'PRIVATE_KEY = """<redacted>', '', '', '"""',
    '    response = requests.post("https://api.example.test/login", json={"user": "ana", "password": "<redacted>"})',
    '    response = requests.get("https://api.example.test/me", headers={"Authorization": "<redacted>"}, cookies=dict(session="<redacted>"))',
  ]);
  // Java: a constant, both halves of a string put together with +, and a text block over four lines.
  assert.deepEqual([8, 9, 10, 14, 15, 16, 17, 19].map((line) => at('src/test/java/shop/LoginTest.java', line)), [
    '    private static final String SLACK_TOKEN = "<redacted>";', '    private final String apiSecret = "<redacted>" + "<redacted>";', '    private String owner = "Ana";',
    '        String password = "<redacted>"', '', '', ';', '        assertEquals("ana", session.user());',
  ]);
  // Scala has no grammar here: the text passes do the work. A typed val, a Map entry with ->, and an email address.
  assert.deepEqual([4, 5, 6, 10].map((line) => at('spec/CartSpec.scala', line)), [
    '  val apiKey: String = "<redacted>"', '  val settings = Map("password" -> "<redacted>", "region" -> "eu")', '  val owner = "<redacted>"', '    cart.add("apple")',
  ]);
  assert.ok(plan.redactions >= 20);

  // llm.redact: false sends the files as they are.
  const plain = await planLlmReview({ root: dir, config: resolveConfig({ llm: { redact: false } }).config, report, models, parser });
  assert.deepEqual([plain.redactions, plain.entries[0].source], [0, fs.readFileSync(path.join(dir, 'tests', 'cart.test.ts'), 'utf8')]);
});

test('text that has the shape of a secret is replaced wherever it stands, in any language', () => {
  const cases = [
    [`key = ${SECRETS.__AWS__}`, 'key = <redacted>'],
    [`curl -H "Authorization: Bearer ${SECRETS.__OPAQUE__}" https://api.example.test`, 'curl -H "Authorization: Bearer <redacted>" https://api.example.test'],
    [`Authorization: Basic ${Buffer.from('ana:not-real').toString('base64')}`, 'Authorization: Basic <redacted>'],
    [`let t = "${SECRETS.__JWT__}";`, 'let t = "<redacted>";'],
    [`export GH=${SECRETS.__GITHUB__}`, 'export GH=<redacted>'],
    [`github_${'pat_'}11AAAAAAA0notARealToken`, '<redacted>'],
    [`slack(${SECRETS.__SLACK__}, ${SECRETS.__SLACK__.replace('xoxb', 'xoxp')})`, 'slack(<redacted>, <redacted>)'],
    [`# ${SECRETS.__OPENAI__}`, '# <redacted>'],
    ['mail to ana.lee+test@mail.example.test now', 'mail to <redacted> now'],
    [`a\n${SECRETS.__PRIVATE_KEY__}\nb`, 'a\n<redacted>\n\n\n\nb'],
  ];
  for (const [before, after] of cases) {
    const result = redactText(before);
    assert.deepEqual([result.text, result.count > 0, lines(result.text).length], [after, true, lines(before).length], before);
  }
  // Not secrets: a short sk- word, a decorator, a version after @, a private key header with no end, and plain words.
  for (const text of ['risk-free', 'sk-short', '@pytest.mark.skip', 'uses: actions/checkout@v7', 'npm i left-pad@1.3.0', '-----BEGIN PRIVATE KEY-----', 'Bearer of news', 'AKIA1234']) {
    assert.deepEqual(redactText(text), { text, count: 0 }, text);
  }
});

test('a string given to a name that sounds like a secret is replaced: the forms that are read without a syntax tree', () => {
  const cases = [
    ['password = "x1"', 'password = "<redacted>"'], ["user.apiKey = 'x1'", "user.apiKey = '<redacted>'"], ['api_key: "x1"', 'api_key: "<redacted>"'], ['"auth-token": "x1"', '"auth-token": "<redacted>"'],
    ['secret => "x1"', 'secret => "<redacted>"'], ['"cookie" -> "x1"', '"cookie" -> "<redacted>"'], ['token := "x1"', 'token := "<redacted>"'], ['val bearer: String = "x1"', 'val bearer: String = "<redacted>"'],
    ['SESSION_ID=f"x1"', 'SESSION_ID=f"<redacted>"'], ['let PassWord = `x1`;', 'let PassWord = `<redacted>`;'], ['password = "a \\" b"', 'password = "<redacted>"'], ['password = ""', 'password = "<redacted>"'],
    ['login(password="x1", user="ana")', 'login(password="<redacted>", user="ana")'],
  ];
  for (const [before, after] of cases) assert.deepEqual(redactText(before), { text: after, count: 1 }, before);
  // Not replaced: another name, a comparison, a value that is not a string, and a value that is already replaced.
  for (const text of ['user = "ana"', 'if (password == "x1") {}', 'password = read_secret()', 'tokens = 3', 'password = "<redacted>"', 'title: "Reset your password"']) {
    assert.deepEqual(redactText(text), { text, count: 0 }, text);
  }
  assert.ok(['password', 'pass', 'client_secret', 'accessToken', 'API-KEY', 'apikey', 'Authorization', 'bearer', 'Cookie', 'sessionId'].every((name) => SECRET_NAME.test(name)));
  assert.ok(!['user', 'title', 'region', 'label'].some((name) => SECRET_NAME.test(name)));
  assert.equal(REDACTED, '<redacted>');
});

test('with a syntax tree: strings over several lines, strings inside the value, code that is not searched, and text that is not ASCII', async () => {
  const redact = async (text, file, language) => (await redactFile(text, file, language, parser)).text;
  // The positions of the tree are right after characters outside ASCII.
  assert.equal(await redact("const título = 'añadir 🛒';\nconst token = 'x1' + other;\n", 'a.test.ts', 'typescript'), 'const título = \'añadir 🛒\';\nconst token = "<redacted>" + other;\n');
  // A value that is code of its own is not searched. A default value and a class field are.
  assert.equal(
    await redact("const session = async () => {\n  await page.goto('/cart');\n};\nfunction login(password = 'x1') {}\nclass A { secret = 'x2'; static apiKey = cond ? 'x3' : `x4`; }\n", 'a.test.js', 'javascript'),
    'const session = async () => {\n  await page.goto(\'/cart\');\n};\nfunction login(password = "<redacted>") {}\nclass A { secret = "<redacted>"; static apiKey = cond ? "<redacted>" : "<redacted>"; }\n',
  );
  assert.equal(await redact('const auth = { user: "ana", roles: ["admin"] };\nprops.token ??= "x1";\n', 'a.test.tsx', 'typescript'), 'const auth = { user: "<redacted>", roles: ["<redacted>"] };\nprops.token ??= "<redacted>";\n');
  assert.equal(
    await redact('PASSWORD = (\n    "x1"\n    "x2"\n)\ndef login(user, token="x3", *, secret: str = "x4"):\n    creds["password"] = f"x5{user}"\n    name = "ana"\n', 'test_a.py', 'python'),
    'PASSWORD = (\n    "<redacted>"\n\n)\ndef login(user, token="<redacted>", *, secret: str = "<redacted>"):\n    creds["password"] = "<redacted>"\n    name = "ana"\n',
  );
  assert.equal(
    await redact('class A {\n  @Value(password = "x1") String p;\n  void f() { this.token = "x2"; String name = "ana"; }\n}\n', 'ATest.java', 'java'),
    'class A {\n  @Value(password = "<redacted>") String p;\n  void f() { this.token = "<redacted>"; String name = "ana"; }\n}\n',
  );
  // Which grammar reads which file. A language with no adapter has none, and its files get the text passes only.
  assert.deepEqual([grammarFor('a.tsx', 'typescript'), grammarFor('a.mts', 'typescript'), grammarFor('a.cjs', 'javascript'), grammarFor('a.py', 'python'), grammarFor('A.java', 'java'), grammarFor('A.scala', 'generic'), grammarFor('a.rb', 'ruby')],
    ['tsx', 'typescript', 'javascript', 'python', 'java', null, null]);
  // No tree for Scala: a string in triple quotes over two lines is replaced as a whole, and the lines below keep their numbers.
  assert.equal(await redact('val token = """a\nb"""\nval password = "x1"\nval note = """c\nd"""\n', 'ASpec.scala', 'generic'), 'val token = """<redacted>\n"""\nval password = "<redacted>"\nval note = """c\nd"""\n');
  // A grammar that cannot be loaded: the file still gets the text passes.
  const broken = createTreeSitterService({ readAsset: () => { throw new Error('no assets here'); } });
  assert.deepEqual(await redactFile("const password = 'x1';\n", 'a.test.ts', 'typescript', broken), { text: "const password = '<redacted>';\n", count: 1 });
});
