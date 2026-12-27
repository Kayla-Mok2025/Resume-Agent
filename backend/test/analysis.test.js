const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const app = require('../src');
const request = global.fetch;
let server, url;
before(async () => {
  server = app.listen(0, '127.0.0.1');
  await require('node:events').once(server, 'listening');
  url = 'http://127.0.0.1:' + server.address().port + '/api/analyze';
});
after(() => server.close());

async function submit(t, answer, action = 'match_score', filename = 'resume.txt', key = 'test') {
  process.env.GEMINI_API_KEY = key;
  t.mock.method(global, 'fetch', async (_, options) => {
    assert.equal(options.headers['x-goog-api-key'], 'test');
    return Response.json({ candidates: [{ content: { parts: [{ text: JSON.stringify(answer) }] } }] });
  });
  const form = new FormData();
  form.append('action', action);
  form.append('jd', 'Backend engineer');
  form.append('resume', new Blob(['Built APIs']), filename);
  return request(url, { method: 'POST', body: form });
}

const match = { score: 87, overall_comment: 'Good fit', matched_points: ['APIs'], gaps: [], suggestions: [] };
const fixtures = {
  match_score: match,
  polish_experience: { summary: 'Clarify', items: [{ section: 'Work', original: 'Built APIs', optimized: 'Developed APIs', reason: 'Verb' }] },
  custom_intro: { opening: 'Hello', highlights: ['APIs'], full_script: 'I build APIs.' },
  question_prediction: { summary: 'Practice', questions: [{ question: 'What did you build?', answer: 'APIs' }] },
};
for (const [action, answer] of Object.entries(fixtures)) {
  test(action, async t => {
    const res = await submit(t, answer, action);
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { action, answer });
  });
}
for (const score of [150, -1, 'bad', undefined, 1.5]) {
  test('reject invalid score ' + score, async t => {
    assert.equal((await submit(t, { ...match, score })).status, 502);
  });
}
test('no credentials', async t => assert.equal((await submit(t, {}, 'match_score', 'cv.txt', '')).status, 503));
test('unsupported task', async t => assert.equal((await submit(t, {}, 'constructor')).status, 400));
test('invalid PDF', async t => assert.equal((await submit(t, {}, 'match_score', 'bad.pdf')).status, 422));
