# InterviewAI

**AI-Driven Interview Simulation and Response Assessment Using NLP**

A full-stack technical interview practice platform that generates questions based on a candidate's selected role, skills and difficulty, evaluates written answers using a large language model, and tracks performance over multiple interview sessions.

[Try the live application](https://interviewai-web-8o9k.onrender.com/) · [AI service health](https://interviewai-nlp.onrender.com/health)

> The application is deployed on Render. The first request may take longer when a free-tier service is waking up. Create an account to start a practice interview.

## Why InterviewAI?

Preparing for technical interviews is difficult without consistent feedback on which concepts are understood and which need more work. InterviewAI provides repeatable, configurable mock interviews with structured scoring, actionable feedback and a record of previous performance.

## Features

- **Configurable interview sessions:** select a job role, up to five technical skills, difficulty (Beginner, Intermediate or Advanced), and 3, 5 or 10 questions.
- **AI-generated questions:** Gemini generates questions tailored to the selected interview configuration.
- **Structured answer assessment:** evaluate correctness, relevance, clarity and completeness; return scores, strengths, two improvement suggestions and written feedback.
- **Session results:** aggregate question-level assessments into an overall score and skill-wise performance summary.
- **Interview history:** access previously completed sessions with filtering, sorting and pagination.
- **Performance analytics:** view score trends, metric averages, skill performance and targeted improvement insights.
- **User authentication:** register, log in and access personal interview records using JWT authentication in HTTP-only cookies.

## Technology Stack

| Layer | Technologies |
| --- | --- |
| Frontend | React, Vite, JavaScript, CSS, Recharts |
| Application API | Node.js, Express |
| AI service | Python, FastAPI, Pydantic |
| LLM integration | Google Gemini Developer API, Google Gen AI SDK |
| Database | MongoDB Atlas, Mongoose |
| Authentication and security | bcrypt, JWT, Helmet, CORS, rate limiters, origin validation |
| Testing | Vitest, React Testing Library, Node.js test runner, pytest, FastAPI TestClient |
| Deployment | Render |

## System Architecture

The browser communicates with the Express application API. Express manages authentication, validation, data persistence and session aggregation. The separate FastAPI service handles AI question generation and answer assessment.

For detailed system design, database relationships,
interview workflow, and sequence diagrams, see
[Architecture Documentation](docs/ARCHITECTURE.md).

```mermaid
flowchart LR
    U[Candidate] --> FE[React frontend]
    FE -->|REST requests| BE[Node.js / Express API]
    BE -->|Read and write| DB[(MongoDB Atlas)]
    BE -->|Protected HTTP requests| AI[Python / FastAPI]
    AI -->|Structured generation| G[Gemini API]
    G --> AI
    AI --> BE
    BE --> FE
```

In production, Express serves the compiled React application and API on the same origin; FastAPI is deployed as a separate web service. Gemini credentials stay on the server and are never exposed to the browser.

### Request flow

1. The candidate logs in and configures a mock interview.
2. Express validates the configuration and requests questions from FastAPI.
3. FastAPI builds a prompt, requests structured JSON from Gemini and validates the response.
4. As the candidate submits each answer, Express forwards it for evaluation and saves the assessment in MongoDB.
5. On interview completion, Express retrieves the stored assessments, calculates session summaries and persists the session.
6. React presents detailed results, interview history and performance analytics.

## Assessment Methodology

The AI service requests four independent scores between 0 and 100. The application calculates the overall score using fixed weights rather than asking the LLM to invent a combined score.

| Metric | Weight | Evaluates |
| --- | ---: | --- |
| Technical correctness | 35% | Factual accuracy and understanding |
| Relevance | 25% | How directly the answer addresses the question |
| Clarity | 20% | Organization and communication |
| Completeness | 20% | Coverage of the expected concepts at the chosen difficulty |

```text
Overall score = (Correctness × 0.35)
              + (Relevance × 0.25)
              + (Clarity × 0.20)
              + (Completeness × 0.20)
```

For metric scores of 100, 100, 95 and 90 respectively, the weighted score is **97/100**. The session overall score is the arithmetic mean of the saved per-question overall scores.

The AI integration includes JSON schema-based generation, Pydantic response validation, configurable primary and fallback models, request timeouts and error handling. Candidate responses are treated as untrusted data in the assessment prompt. Prompt-level defenses reduce risk but do not guarantee immunity to prompt injection.

### Example from a live deployment test

A three-question intermediate interview was completed through the deployed API using Java and DBMS questions.

| Answer quality | Overall score |
| --- | ---: |
| Correct | 97.00 |
| Partially correct | 74.75 |
| Incorrect | 31.50 |
| **Session average** | **67.75** |

All three assessments were saved successfully. The AI service recorded processing times of 5.23 s, 0.85 s and 4.04 s (mean: 3.37 s), excluding additional network latency. These results are observations from one sample interview, not a validated accuracy metric or a latency guarantee.

## Data Model

| Collection | Responsibility |
| --- | --- |
| Users | Account details and password hashes |
| Interview attempts | Question, candidate answer, rubric scores, feedback, assessment version and owning user |
| Interview sessions | Interview configuration, attempt references, aggregate scores, per-skill performance and completion metadata |

Completed session summaries are derived from persisted assessments, not client-supplied scores. User ownership checks protect interview records. Unique attempt references and session reuse checks help prevent duplicate session creation, and database indexes support history queries.

## Project Structure

```text
ai-interview-assessment/
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── components/
│   │   ├── constants/
│   │   ├── context/
│   │   ├── hooks/
│   │   ├── pages/
│   │   ├── services/
│   │   └── utils/
│   ├── tests/
│   └── package.json
├── backend/
│   ├── config/
│   ├── controllers/
│   ├── middleware/
│   ├── models/
│   ├── routes/
│   ├── services/
│   ├── utils/
│   ├── tests/
│   ├── app.js
│   ├── server.js
│   └── package.json
├── ai-service/
│   ├── app/
│   │   ├── main.py
│   │   ├── config.py
│   │   ├── schemas.py
│   │   ├── security.py
│   │   ├── gemini_service.py
│   │   ├── assessment_service.py
│   │   └── question_generator.py
│   └── requirements.txt
└── README.md
```

## Getting Started

### Prerequisites

- Node.js 24 and npm (the Node.js version used in the test workspace)
- Python 3.12 and pip (the Python version used in the test workspace)
- MongoDB Atlas cluster or compatible MongoDB instance
- Google Gemini API key with access to the configured text-generation models

Clone or download this repository, then run the following commands from the project root.

### 1. Configure the environment

Generate two independent secrets with at least 32 bytes each. For example, run `openssl rand -hex 32` twice. Use one result for `JWT_SECRET` and the other for `AI_SERVICE_KEY`.

Create `backend/.env`:

```dotenv
NODE_ENV=development
PORT=3000
MONGODB_URI=your_mongodb_connection_string
FRONTEND_URL=http://localhost:5173
AI_SERVICE_URL=http://127.0.0.1:8000
AI_SERVICE_TIMEOUT_MS=120000
JWT_SECRET=replace_with_your_generated_jwt_secret
AI_SERVICE_KEY=replace_with_your_generated_internal_service_key
TRUST_PROXY_HOPS=0
```

Create `ai-service/.env`:

```dotenv
GEMINI_API_KEY=your_gemini_api_key
GEMINI_MODEL=gemini-3.5-flash-lite
GEMINI_FALLBACK_MODEL=gemini-3.5-flash
AI_SERVICE_KEY=replace_with_the_same_internal_service_key_as_backend
```

- Use the same `AI_SERVICE_KEY` in both server-side services. It must be different from `JWT_SECRET`.
- Replace all example values with your own credentials before starting.
- Keep the Gemini API key, database URI and secrets out of Git and frontend code. Never place secrets in a `VITE_*` environment variable.
- The configured Gemini model IDs must be supported for text generation by your API account.
- Allow your development machine to connect to the configured MongoDB instance.
- The Vite frontend uses `http://localhost:3000` by default during development and same-origin API requests in production. Set `VITE_API_BASE_URL` only when using a different backend origin.

### 2. Start the AI service

In terminal 1, from the project root (macOS/Linux):

```bash
cd ai-service
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
python -m uvicorn app.main:app --reload --port 8000
```

AI service: http://127.0.0.1:8000

### 3. Start the backend

In terminal 2, from the project root:

```bash
cd backend
npm ci
npm run dev
```

Backend: http://localhost:3000

### 4. Start the frontend

In terminal 3, from the project root:

```bash
cd frontend
npm ci
npm run dev
```

Open http://localhost:5173, register an account and start an interview.

### 5. Verify service readiness

```bash
curl http://127.0.0.1:8000/ready
curl http://localhost:3000/api/ready
```

The AI readiness endpoint confirms that the provider client is configured; the backend readiness endpoint checks MongoDB connectivity. Neither endpoint on its own guarantees that a Gemini generation request will succeed.

## API Overview

### Express application API

| Method | Endpoint | Purpose |
| --- | --- | --- |
| GET | `/api/health` | Application liveness |
| GET | `/api/ready` | Database readiness |
| POST | `/api/auth/register` | Register a user |
| POST | `/api/auth/login` | Log in and set authentication cookie |
| GET | `/api/auth/me` | Retrieve authenticated user |
| POST | `/api/auth/logout` | Clear authentication cookie |
| POST | `/api/questions/generate` | Generate an interview question set |
| POST | `/api/assessments` | Evaluate and save an answer |
| POST | `/api/sessions` | Complete and persist a session |
| GET | `/api/sessions` | Retrieve interview history |
| GET | `/api/sessions/:id` | Retrieve a saved session |
| GET | `/api/analytics` | Retrieve performance analytics |

Interview, history and analytics endpoints require authentication. State-changing API requests must also include the trusted frontend `Origin` header (automatically supplied by the browser for appropriate requests).

### FastAPI AI service

| Method | Endpoint | Purpose |
| --- | --- | --- |
| GET | `/health` | AI service liveness and configuration summary |
| GET | `/ready` | Provider configuration readiness |
| POST | `/generate-questions` | Generate structured interview questions |
| POST | `/assess` | Evaluate an interview answer |

The two AI POST endpoints require an `X-Internal-API-Key` header matching the service's configured key. This server-to-server credential is not a browser authentication token. Interactive OpenAPI documentation is available locally at http://127.0.0.1:8000/docs.

For detailed endpoint specifications, authentication,
request and response examples, and testing instructions,
see the [API Documentation](docs/API.md).

A [Postman Collection](docs/postman/InterviewAI.postman_collection.json)
is also available for manual API testing.


## Testing

The project has separate regression suites for the frontend, application API and AI service. The test suites use controlled dependencies and fixtures instead of requiring live user accounts or consuming Gemini quota.

Run frontend tests and production build:

```bash
cd frontend
npm ci
npm run lint
npm test
npm run build
```

Run backend tests from the project root:

```bash
cd backend
npm ci
node --test tests/*.test.js
```

If the FastAPI regression suite from the testing phase is included in your checkout, run it from `ai-service/` with its virtual environment activated:

```bash
python -m pip install -r requirements-dev.txt
python -m pytest -q
```

### Verified regression results

| Suite | Passing tests |
| --- | ---: |
| React frontend | 41 |
| Express backend and deployment configuration | 50 |
| FastAPI regression workspace (with difficulty and transport-error fixes) | 56 |

These counts are from the development test workspaces, not a measurement of live uptime or a guarantee of a particular Git commit's test status. The live deployment was also smoke-tested for registration, login, unauthorized access rejection, AI question generation, assessments, session creation, duplicate session handling, history and analytics. Logout succeeded on retry after one transient gateway error.

## Deployment

The application is deployed using two Render web services:

| Component | Deployment |
| --- | --- |
| Web application (React build + Express API) | [Live application](https://interviewai-web-8o9k.onrender.com/) |
| Python AI service | [Service readiness](https://interviewai-nlp.onrender.com/ready) |
| Database | MongoDB Atlas |

For an equivalent setup:

- Build the frontend and install backend dependencies from the repository root: `npm ci --prefix frontend && npm run build --prefix frontend && npm ci --prefix backend`.
- Start the web application with `cd backend && npm start`.
- Set `NODE_ENV=production`, configure an exact HTTPS `FRONTEND_URL` with no trailing slash, point `AI_SERVICE_URL` to the AI service, and set the required server-side secrets.
- Build the AI service from `ai-service/` using `pip install -r requirements.txt` and start it with `uvicorn app.main:app --host 0.0.0.0 --port $PORT`.
- Use `/api/ready` for the web readiness check. The AI service exposes `/ready` for its readiness check.
- Configure proxy trust to match the actual hosting network and verify IP-based rate limiting. Do not guess a trusted proxy count.

The web service uses the compiled frontend from `frontend/dist/`. Keep the production frontend API base URL relative unless intentionally deploying cross-origin.

## Security and Design Considerations

- Passwords are stored as bcrypt hashes; JWT authentication is carried in HTTP-only cookies with SameSite=Lax and Secure in production.
- Exact-origin checks, CORS, Helmet headers and request-size limits help constrain web requests.
- Endpoint-specific rate limiting mitigates abuse of expensive AI operations.
- Separate internal service authentication protects AI generation endpoints.
- Backend authorization checks restrict interview records to their owners.
- Server-side validation, structured LLM outputs and deterministic scoring improve consistency.
- Timeouts, fallback models, health/readiness endpoints and graceful shutdown support operational reliability.

## Limitations and Future Work

- LLM-generated scores and feedback can vary or contain mistakes; InterviewAI is a practice aid, not an automated hiring decision system.
- The observed assessment scores are illustrative, not evidence of a statistically validated evaluation model.
- Provider availability, API quotas and free-tier cold starts can affect response times.
- Multi-user load, broader prompt-injection robustness and production-scale reliability require further validation.
- Future improvements could include a larger human-reviewed evaluation dataset, accessibility testing and operational monitoring.

## Application screenshots

The following screenshots show the actual application interface with illustrative, synthetic local demo data.

| Interview setup | Interview simulation |
| --- | --- |
| ![Interview setup](docs/screenshots/03-setup.png) | ![Interview question](docs/screenshots/04-interview.png) |

| Results | Performance analytics |
| --- | --- |
| ![Interview results](docs/screenshots/05-results.png) | ![Performance analytics](docs/screenshots/08-analytics.png) |

[Full demo and screenshot guide](docs/DEMO.md)

---

Developed as a computer science engineering mini-project focused on full-stack software development, NLP/LLM integration and interview preparation.
