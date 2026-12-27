# Ximi Career

Compare a resume with a North American job posting. Choose a job match review, resume edits, a personal pitch or interview practice. Scores are model estimates. Review any proposed edits against your actual experience.

## Run locally

Use Node.js 22 and npm. In the first terminal:

```sh
cd backend
npm ci
cp .env.example .env
# Set GEMINI_API_KEY in the local file before starting.
npm run dev
```

In a second terminal:

```sh
cd frontend
npm ci
npm run dev
```

Open http://localhost:5173. Vite proxies /api to port 3001. Override GEMINI_MODEL in backend/.env if you need a different Gemini model supporting PDF input and JSON output.

## Data flow

React stores the selected file in IndexedDB and the job description in localStorage. Remove each input in the app to clear its local copy. Use a redacted resume, especially on a shared computer.

Each analysis sends the file and job description to Express. The server reads DOCX or UTF-8 TXT into text or passes a PDF inline, then calls Google Gemini. Zod validates the response before React renders it. No server database is required. Keep credentials on the server. Add access controls and rate limits before exposing this service publicly.

## API

POST /api/analyze accepts multipart form data.

| Field | Accepted input |
| --- | --- |
| resume | PDF, DOCX or TXT up to 10 MiB. Extracted text is limited to 100,000 characters. |
| jd | Job description up to 5,000 characters |
| action | match_score, polish_experience, custom_intro or question_prediction |

Success returns an action and a validated answer object. See [output schemas](backend/src/analysis.js). Errors return an error string. Missing server credentials return 503. Invalid model output returns 502.

## Verify and build

- Run `npm test` in backend for offline API tests with mock model responses.
- Run `npm run build` in frontend to produce backend/public. Run `npm start` in backend to serve it.
- For Docker, run `docker build -t ximi .` at the repository root, then `docker run --rm --env-file backend/.env -e PORT=8080 -p 127.0.0.1:8080:8080 ximi`.
