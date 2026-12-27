const express = require('express');
const multer = require('multer');
const mammoth = require('mammoth');
const { tasks, analyze } = require('../analysis');

const router = express.Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024, files: 1, fields: 2, fieldSize: 24000 },
});

async function readResume({ originalname, buffer }) {
  if (/\.pdf$/i.test(originalname) && buffer.subarray(0, 5).toString() === '%PDF-') {
    return { inlineData: { mimeType: 'application/pdf', data: buffer.toString('base64') } };
  }
  let text;
  if (/\.docx$/i.test(originalname)) text = (await mammoth.extractRawText({ buffer })).value;
  if (/\.txt$/i.test(originalname)) text = new TextDecoder('utf-8', { fatal: true }).decode(buffer);
  if (!text?.trim() || text.length > 100000) throw new Error('Invalid document');
  return { text: 'Resume: ' + text };
}

router.post('/analyze', upload.single('resume'), async (req, res) => {
  res.set('Cache-Control', 'no-store');
  const { action, jd } = req.body || {};
  if (typeof action !== 'string' || !Object.hasOwn(tasks, action)) {
    return res.status(400).json({ error: 'Choose a supported task.' });
  }
  if (typeof jd !== 'string' || !jd.trim() || jd.length > 5000) {
    return res.status(400).json({ error: 'Enter a job description of up to 5,000 characters.' });
  }
  if (!req.file?.size) return res.status(400).json({ error: 'Choose a nonempty resume.' });
  let resume;
  try {
    resume = await readResume(req.file);
  } catch {
    return res.status(422).json({ error: 'Use a readable PDF, DOCX or UTF-8 TXT resume.' });
  }
  if (!process.env.GEMINI_API_KEY?.trim()) {
    return res.status(503).json({ error: 'Analysis is unavailable. Configure GEMINI_API_KEY on the server.' });
  }
  try {
    const answer = await analyze(action, jd.trim(), resume);
    return res.json({ action, answer });
  } catch (err) {
    if (err.status === 429) return res.status(429).json({ error: 'Please retry later.' });
    if (err.name === 'TimeoutError') return res.status(504).json({ error: 'Analysis timed out. Try again.' });
    return res.status(502).json({ error: 'Could not obtain a valid analysis. Try again.' });
  }
});

router.use((err, req, res, next) => {
  if (err.code === 'LIMIT_FILE_SIZE') return res.status(413).json({ error: 'Choose a file under 10 MB.' });
  res.status(400).json({ error: 'Check your file and form fields.' });
});

module.exports = router;
