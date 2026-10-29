
# Ximi Career · AI Resume Assistant

> Upload your resume and paste a job description to receive AI-powered job matching analysis, resume optimization suggestions, personalized self-introductions, and predicted interview questions.

---

## Table of Contents

- [Feature Demo](#feature-demo)
- [System Architecture](#system-architecture)
- [Tech Stack](#tech-stack)
- [Getting Started](#getting-started)
- [Project Structure](#project-structure)
- [API Reference](#api-reference)
- [Dify Chatflow Configuration](#dify-chatflow-configuration)
- [Smart Context Reuse](#smart-context-reuse)

---

## Feature Demo

### Home Page

<img width="1287" height="1252" alt="AI Resume Assistant home page" src="https://github.com/user-attachments/assets/255ed833-a998-4b61-b85e-4d23f463dbc2" />

### Job Matching Analysis

<!-- TODO: Add screenshot of match_score results -->

### Resume Optimization Suggestions

<!-- TODO: Add screenshot of polish_experience results -->

### Personalized Self-Introduction

<!-- TODO: Add screenshot of custom_intro results -->

### Interview Question Prediction

<!-- TODO: Add screenshot of interview_questions results -->

---

## System Architecture

<img width="1732" height="2302" alt="AI Resume Assistant system architecture diagram" src="https://github.com/user-attachments/assets/f72d3dac-cc97-46ac-a17f-deaf65ecc7d4" />

---

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 18 + Vite |
| Styling | Tailwind CSS v4 (`@tailwindcss/vite`) |
| Local Persistence | IndexedDB (resume files) + localStorage (job descriptions) |
| Backend | Node.js + Express |
| File Upload Handling | multer (`multipart/form-data`) |
| AI Orchestration | Dify Chatflow |
| LLM | Google Gemini (configurable through Dify) |

---

## Getting Started

### 1. Configure Backend Environment Variables

Navigate to the backend directory and create a local environment file:

```bash
cd backend
cp .env.example .env
```

Edit `.env` with your Dify configuration:

```env
DIFY_API_KEY=app-xxxxxxxxxxxxxxxxxxxx
DIFY_BASE_URL=https://api.dify.ai/v1
DIFY_APP_MODE=chatflow
PORT=3001
```

`DIFY_APP_MODE` supports `chatflow` or `workflow`.

### 2. Start the Backend

```bash
cd backend
npm install
npm run dev
```

The development command uses nodemon for automatic server restarts.

Alternatively, start the application in production mode:

```bash
npm start
```

The backend runs at:

`http://localhost:3001`

### 3. Start the Frontend

Open another terminal:

```bash
cd frontend
npm install
npm run dev
```

The frontend runs at:

`http://localhost:5173`

Vite automatically proxies requests matching `/api/*` to the backend.

---

## Project Structure

```text
ResumeAgent2/
├── backend/
│   ├── .env.example
│   ├── package.json
│   └── src/
│       ├── index.js
│       │   # Express entry point and route registration
│       └── routes/
│           └── resumeAssistant.js
│               # Resume upload handling and Dify API integration
│
└── frontend/
    ├── vite.config.js
    │   # Vite configuration and /api proxy
    ├── index.html
    └── src/
        ├── App.jsx
        │   # Global state, navigation, and submission logic
        ├── main.jsx
        ├── index.css
        │   # Tailwind styles and custom animations
        └── components/
            ├── Header.jsx
            │   # Navigation header
            ├── HeroSection.jsx
            │   # Hero title and description
            ├── ResumeUploadCard.jsx
            │   # Drag-and-drop and click-to-upload interface
            ├── JobDescriptionCard.jsx
            │   # Job description input
            ├── FeatureOptionGrid.jsx
            │   # Four-feature selection grid
            ├── PrimaryActionSection.jsx
            │   # Start analysis button
            ├── AnalysisProgressPanel.jsx
            │   # Three-step progress indicator
            ├── ResultPage.jsx
            │   # Results page container
            ├── DifyResultRenderer.jsx
            │   # Structured JSON response renderer
            └── FontPreview.jsx
                # Font preview for development
```

---

## API Reference

### `POST /api/resume-assistant`

**Content-Type:** `multipart/form-data`

This endpoint processes resume-related AI tasks by forwarding user inputs to the configured Dify application.

### Request Parameters

| Field | Type | Required | Description |
|---|---|---|---|
| `action` | string | Yes | Type of analysis task |
| `resume` | File | No | Resume file (`pdf`, `doc`, `docx`, or `txt`); sent on the initial request or when changed |
| `jd` | string | No | Job description; sent on the initial request or when updated |
| `conversation_id` | string | No | Dify conversation ID used to reuse context across requests |

### Supported Actions

| Action | Feature | JSON Response Fields |
|---|---|---|
| `match_score` | Job matching analysis | `score`, `overall_comment`, `matched_points[]`, `gaps[]`, `suggestions[]` |
| `polish_experience` | Resume optimization | `summary`, `items[].{section, original, optimized, reason}` |
| `custom_intro` | Personalized self-introduction | `opening`, `highlights[]`, `full_script` |
| `interview_questions` | Interview question prediction | `summary`, `questions[].{question, answer}` |

### Example Response

```json
{
  "answer": "{ ... }",
  "conversation_id": "abc-123-..."
}
```

The `answer` field contains the response generated by the selected Dify workflow branch.

The `conversation_id` can be reused in subsequent requests to preserve the conversation context.

---

## Dify Chatflow Configuration

The Dify Chatflow requires the following input variables:

| Variable | Type | Description |
|---|---|---|
| `action` | String | Required task identifier |
| `jd` | String | Optional job description |
| `resume` | File (document) | Optional resume file |

### Workflow Logic

The Chatflow routes requests to different branches based on the value of `action`.

Each branch:

1. Receives the relevant user inputs.
2. Executes an LLM task-specific prompt.
3. Generates a structured JSON response.
4. Returns the result to the application.

Dify automatically manages `sys.conversation_id`.

The frontend sends the returned `conversation_id` with subsequent requests, allowing the application to reuse existing resume and job-description context without resending unchanged inputs.

---

## Smart Context Reuse

To avoid repeatedly uploading large resume files or long job descriptions, the frontend tracks whether each input has already been sent to Dify.

### State Variables

| Variable | Purpose | Reset Condition |
|---|---|---|
| `resumeSentToServer` | Indicates whether the current resume has been sent to Dify | User uploads a new resume or removes the existing file |
| `jdSentToServer` | Indicates whether the current job description has been sent to Dify | User edits or removes the job description |

### Request Preparation

Before submitting a request, the application determines whether the resume and job description need to be sent:

```javascript
const sendResume = !resumeSentToServer && !!resumeFile;

const sendJd = !jdSentToServer && jd.trim().length > 0;
```

If the inputs have already been sent and have not changed, they can be omitted from subsequent requests that reuse the same conversation context.

### State Update Strategy

Both state flags are set to `true` **before sending the request**, rather than after successful completion.

This prevents repeated uploads when Dify returns an error, such as an exhausted API quota.

The mechanism reduces redundant input transfers across multiple analysis tasks.

---
