# InterviewAI — REST API reference

This reference covers the React-facing Express API and the internal FastAPI NLP service. It is based on the shared implementation and previously tested deployment. Response examples are illustrative, with synthetic IDs and account data; AI outputs vary.

## 1. Base URLs and conventions

| Service | Local development | Deployed |
| --- | --- | --- |
| Express web API | `http://localhost:3000` | `https://interviewai-web-8o9k.onrender.com` |
| Trusted browser origin | `http://localhost:5173` | `https://interviewai-web-8o9k.onrender.com` |
| FastAPI NLP service | `http://127.0.0.1:8000` | `https://interviewai-nlp.onrender.com` |

Express endpoints use `/api`; FastAPI endpoints do not. JSON request bodies use `Content-Type: application/json`. IDs are MongoDB ObjectId strings (24 hexadecimal characters), dates are ISO 8601 timestamps, and scores are finite numbers between 0 and 100.

### Authentication

- **Express:** successful login sets the `interviewai_token` JWT cookie (HTTP-only, SameSite=Lax, Secure in production, path `/`, 24-hour lifetime). Send cookies on protected requests; the JWT is not returned in the JSON body. Logout clears the cookie; it does not implement server-side token revocation.
- **Origin protection:** state-changing Express API requests, including registration, login and logout, must include an `Origin` header exactly matching `FRONTEND_URL` (no trailing slash). The browser handles this automatically. A missing or untrusted origin produces 403. React uses `credentials: "include"`.
- **FastAPI:** the two AI POST endpoints require the server-side `X-Internal-API-Key` header. Its value must match `AI_SERVICE_KEY` in both services. Do not expose the key or Gemini credentials in the browser or commit them to Git. Health and readiness endpoints do not require the internal key.

### Endpoint index

| Method | Path | Authentication | Success |
| --- | --- | --- | --- |
| GET | `/api/health` | None | 200 |
| GET | `/api/ready` | None | 200 |
| POST | `/api/auth/register` | Trusted origin | 201 |
| POST | `/api/auth/login` | Trusted origin | 200 |
| GET | `/api/auth/me` | JWT cookie | 200 |
| POST | `/api/auth/logout` | Trusted origin | 200 |
| GET | `/api/questions` | JWT cookie | 200 |
| POST | `/api/questions/generate` | JWT cookie + trusted origin | 200 |
| POST | `/api/assessments` | JWT cookie + trusted origin | 201 |
| POST | `/api/sessions` | JWT cookie + trusted origin | 201 or 200 |
| GET | `/api/sessions` | JWT cookie | 200 |
| GET | `/api/sessions/:id` | JWT cookie | 200 |
| GET | `/api/analytics` | JWT cookie | 200 |
| GET | `/health` (FastAPI) | None | 200 |
| GET | `/ready` (FastAPI) | None | 200 |
| POST | `/generate-questions` (FastAPI) | Internal API key | 200 |
| POST | `/assess` (FastAPI) | Internal API key | 200 |

## 2. Express: health and readiness

### GET /api/health

Checks whether the application process is responding.

**200 OK**

```json
{"message":"InterviewAI backend is running","version":"2.0.0"}
```

### GET /api/ready

Checks the Mongoose connection state.

**200 OK**

```json
{"status":"ready","database":"connected"}
```

**503 Service Unavailable:** `{"status":"not_ready","database":"disconnected"}`.

Readiness does not test a Gemini generation request.

## 3. Express: account authentication

### POST /api/auth/register

Creates a user. Registration does not authenticate the user automatically; call login next.

**Request**

```json
{
  "name": "Local API Test",
  "email": "local-api-test@example.test",
  "password": "REPLACE_WITH_A_UNIQUE_TEST_PASSWORD"
}
```

| Field | Validation |
| --- | --- |
| name | Trimmed string, 2–80 characters |
| email | Valid email format, at most 254 characters; trimmed and lowercased |
| password | At least 12 characters, no more than 72 UTF-8 bytes |

**201 Created**

```json
{
  "message": "Account created successfully.",
  "user": {
    "id": "507f1f77bcf86cd799439010",
    "name": "Local API Test",
    "email": "local-api-test@example.test",
    "createdAt": "2026-12-24T10:00:00.000Z"
  }
}
```

Errors: 400 invalid inputs, 409 duplicate email, 429 rate limit, 500 account creation error. Password hashes are not returned.

### POST /api/auth/login

Authenticates credentials and sets the cookie.

**Request**

```json
{
  "email": "local-api-test@example.test",
  "password": "REPLACE_WITH_A_UNIQUE_TEST_PASSWORD"
}
```

**200 OK**

```json
{
  "message": "Login successful.",
  "user": {
    "id": "507f1f77bcf86cd799439010",
    "name": "Local API Test",
    "email": "local-api-test@example.test",
    "createdAt": "2026-12-24T10:00:00.000Z"
  }
}
```

Errors: 400 invalid email/password format, 401 invalid credentials, 429 rate limit, 500 login error.

### GET /api/auth/me

Returns the authenticated user's public account fields (id, name, email, createdAt).

**200 OK**

```json
{
  "user": {
    "id": "507f1f77bcf86cd799439010",
    "name": "Local API Test",
    "email": "local-api-test@example.test",
    "createdAt": "2026-12-24T10:00:00.000Z"
  }
}
```

Errors: 401 missing, expired or invalid cookie; 500 authentication error.

### POST /api/auth/logout

No body required. Clears the authentication cookie.

**200 OK**

```json
{"message":"Logout successful."}
```

A subsequent protected request without a valid cookie receives 401. Logout requires the trusted origin even if already signed out.

## 4. Express: interview questions

### GET /api/questions?role=Frontend%20Developer

Legacy static question bank. The main interview setup uses AI generation instead. Supported static roles: Frontend Developer, Backend Developer, Data Analyst, Software Tester. Missing or unsupported role defaults to Frontend Developer.

**200 OK**

```json
{
  "role": "Frontend Developer",
  "questions": [
    "What is the difference between React state and props?",
    "What is the purpose of useState in React?",
    "How does CSS Flexbox help create responsive layouts?"
  ]
}
```

### POST /api/questions/generate

Generates a set of interview questions through FastAPI.

**Request**

```json
{
  "role": "Software Development Engineer",
  "skills": ["Java", "DBMS"],
  "difficulty": "Intermediate",
  "question_count": 3
}
```

| Field | Validation |
| --- | --- |
| role | Trimmed string, 2–100 characters |
| skills | 1–5 strings, each trimmed to 1–80 characters; no case-insensitive duplicate skills |
| difficulty | Exactly `Beginner`, `Intermediate` or `Advanced` |
| question_count | Integer 3, 5 or 10; defaults to 5 if omitted |

**200 OK — example**

```json
{
  "role": "Software Development Engineer",
  "skills": ["Java", "DBMS"],
  "difficulty": "Intermediate",
  "question_count": 3,
  "questions": [
    {"id":1,"skill":"Java","question":"Explain the contract between equals() and hashCode()."},
    {"id":2,"skill":"DBMS","question":"What is database normalization and why is it useful?"},
    {"id":3,"skill":"Java","question":"How do Java generics improve type safety?"}
  ]
}
```

Question IDs are sequential within the returned set (1 through N). Each question's skill belongs to the requested skills. Generated questions are not stored as a separate database collection. Errors: 400 invalid configuration, 401 unauthenticated, 429 rate limit, 502 invalid/provider response, 503 service unavailable, 504 timeout, 500 internal error.

## 5. Express: assess one answer

### POST /api/assessments

Evaluates one answer through FastAPI and persists the validated result as an individual attempt for the authenticated user. A success response follows the database creation, not just the AI response.

**Request**

```json
{
  "role": "Software Development Engineer",
  "difficulty": "Intermediate",
  "question": "Explain the contract between equals() and hashCode().",
  "answer": "Equal objects must have equal hash codes. Unequal objects can share a hash code. Override both methods consistently for hash based collections."
}
```

| Field | Validation |
| --- | --- |
| role | Trimmed string 2–100 characters |
| difficulty | Beginner, Intermediate or Advanced |
| question | Trimmed string 3–2,000 characters |
| answer | Trimmed string 1–10,000 characters |

**201 Created — illustrative assessment**

```json
{
  "id": "507f1f77bcf86cd799439011",
  "role": "Software Development Engineer",
  "difficulty": "Intermediate",
  "question": "Explain the contract between equals() and hashCode().",
  "wordCount": 22,
  "overallScore": 97,
  "scores": {
    "clarity": 95,
    "relevance": 100,
    "correctness": 100,
    "completeness": 90
  },
  "strengths": ["Correct contract", "Explains hash collisions"],
  "suggestion": "Give an example using HashMap.",
  "suggestions": ["Give an example using HashMap.", "Discuss immutable keys."],
  "feedback": "Accurate explanation; include a practical example.",
  "assessmentVersion": "2.0.0",
  "createdAt": "2026-12-24T10:01:00.000Z"
}
```

- `id` is the saved attempt ID required when completing a session.
- Four metric scores, and `overallScore`, are numeric 0–100. The service calculates the weighted overall score: 35% correctness, 25% relevance, 20% clarity and 20% completeness.
- Strengths: zero to two nonempty strings; suggestions: exactly two nonempty strings; feedback text is nonempty. Each such string is at most 1,000 characters.
- `suggestion` duplicates the first suggestion for compatibility.
- The attempt creation response does not include the submitted answer; the completed session detail includes it.
- Errors: 400 invalid request, 401 not authenticated, 429 rate limit, 502 upstream/invalid response, 503 unavailable, 504 timeout or 500 persistence/internal error. Retrying an ambiguous assessment failure can create another attempt if the first request actually persisted; assessment creation is not guaranteed idempotent.

## 6. Express: completed sessions

### POST /api/sessions

Submit only after all questions have been assessed. The backend retrieves the actual saved attempts, verifies ownership and calculates session scores without trusting client-provided scores.

**Request — replace the example IDs with your own three assessment response IDs**

```json
{
  "role": "Software Development Engineer",
  "skills": ["Java", "DBMS"],
  "difficulty": "Intermediate",
  "questionCount": 3,
  "durationSeconds": 240,
  "attempts": [
    {"attemptId":"507f1f77bcf86cd799439011","questionId":1,"skill":"Java"},
    {"attemptId":"507f1f77bcf86cd799439012","questionId":2,"skill":"DBMS"},
    {"attemptId":"507f1f77bcf86cd799439013","questionId":3,"skill":"Java"}
  ]
}
```

| Field | Validation |
| --- | --- |
| role, skills, difficulty | Same rules as question generation |
| questionCount | Integer 3, 5 or 10; required (camelCase) |
| durationSeconds | Integer 0–86,400 |
| attempts | Exactly questionCount entries; unique valid ObjectId strings and unique integer question IDs from 1 to questionCount |
| attempts[].skill | A selected skill (matches trimmed selected skill exactly) |

The saved attempts must belong to the user and match the supplied role and difficulty. Attempt references cannot already belong to a conflicting session. The current design does not bind the original generated question list server-side, and skill/sequence metadata is supplied in the completion request.

**201 Created:** full session object (see the next endpoint for its structure). A matching retry returns the existing full session with **200 OK**. Reuse of any attempt in a different session returns 409. A concurrent unique-index conflict may also return 409; retrieve history to check whether a session was already created. Other errors: 400 invalid input/configuration, 401 unauthorized, 404 missing/not-owned attempt, 429 rate limit, 500 internal error.

### GET /api/sessions/:id

Returns a completed session and its populated assessment details for the authenticated owner. The same response shape is used by session creation.

**200 OK — example** 

```json
{
  "id": "507f1f77bcf86cd799439014",
  "role": "Software Development Engineer",
  "skills": [
    "Java",
    "DBMS"
  ],
  "difficulty": "Intermediate",
  "questionCount": 3,
  "answeredCount": 3,
  "status": "completed",
  "overallScore": 67.75,
  "averageScores": {
    "clarity": 73.33,
    "relevance": 80.0,
    "correctness": 65.0,
    "completeness": 51.67
  },
  "skillPerformance": [
    {
      "skill": "Java",
      "questionCount": 2,
      "averageScore": 64.25
    },
    {
      "skill": "DBMS",
      "questionCount": 1,
      "averageScore": 74.75
    }
  ],
  "durationSeconds": 240,
  "sessionVersion": "1.0.0",
  "completedAt": "2026-12-24T10:04:00.000Z",
  "createdAt": "2026-12-24T10:04:00.000Z",
  "assessments": [
    {
      "id": "507f1f77bcf86cd799439011",
      "questionId": 1,
      "skill": "Java",
      "question": "Explain the contract between equals() and hashCode().",
      "answer": "Equal objects must have equal hash codes. Unequal objects can share a hash code. Override both methods consistently for hash based collections.",
      "wordCount": 22,
      "overallScore": 97.0,
      "scores": {
        "clarity": 95,
        "relevance": 100,
        "correctness": 100,
        "completeness": 90
      },
      "strengths": [
        "Correct contract",
        "Explains hash collisions"
      ],
      "suggestions": [
        "Give an example using HashMap.",
        "Discuss immutable keys."
      ],
      "feedback": "Accurate explanation; include a practical example.",
      "assessmentVersion": "2.0.0",
      "createdAt": "2026-12-24T10:01:00.000Z"
    },
    {
      "id": "507f1f77bcf86cd799439012",
      "questionId": 2,
      "skill": "DBMS",
      "question": "What is database normalization and why is it useful?",
      "answer": "Normalization organizes tables to reduce repeated information.",
      "wordCount": 7,
      "overallScore": 74.75,
      "scores": {
        "clarity": 75,
        "relevance": 80,
        "correctness": 85,
        "completeness": 50
      },
      "strengths": [
        "Identifies redundancy reduction"
      ],
      "suggestions": [
        "Explain normal forms.",
        "Discuss update anomalies."
      ],
      "feedback": "Correct core idea, but lacks detail.",
      "assessmentVersion": "2.0.0",
      "createdAt": "2026-12-24T10:02:00.000Z"
    },
    {
      "id": "507f1f77bcf86cd799439013",
      "questionId": 3,
      "skill": "Java",
      "question": "How do Java generics improve type safety?",
      "answer": "Generics remove all type checking.",
      "wordCount": 5,
      "overallScore": 31.5,
      "scores": {
        "clarity": 50,
        "relevance": 60,
        "correctness": 10,
        "completeness": 15
      },
      "strengths": [],
      "suggestions": [
        "Explain compile-time type checking.",
        "Provide a parameterized collection example."
      ],
      "feedback": "Incorrect: generics improve compile-time type checking.",
      "assessmentVersion": "2.0.0",
      "createdAt": "2026-12-24T10:03:00.000Z"
    }
  ]
}
```

Errors: 400 malformed session ID, 401 unauthenticated, 404 not found or owned by another user, 429 rate limit, 500 retrieval error or missing referenced assessment.

### GET /api/sessions

Returns a filtered, paginated history of the authenticated user's completed sessions. History items omit the full assessment details; fetch a session by ID to view them.

| Query parameter | Default | Accepted values |
| --- | --- | --- |
| page | 1 | Positive integer 1–10,000 |
| limit | 10 | Positive integer 1–50 |
| role | none | Trimmed exact role string of length 2–100 |
| difficulty | none | Beginner, Intermediate or Advanced |
| skill | none | Trimmed exact skill string of length 1–80 |
| sort | newest | newest, oldest, highest, lowest |

**Example:** `GET /api/sessions?page=1&limit=10&difficulty=Intermediate&skill=Java&sort=newest`.

**200 OK**

```json
{
  "sessions": [
    {
      "id": "507f1f77bcf86cd799439014",
      "role": "Software Development Engineer",
      "skills": [
        "Java",
        "DBMS"
      ],
      "difficulty": "Intermediate",
      "questionCount": 3,
      "answeredCount": 3,
      "status": "completed",
      "overallScore": 67.75,
      "averageScores": {
        "clarity": 73.33,
        "relevance": 80.0,
        "correctness": 65.0,
        "completeness": 51.67
      },
      "durationSeconds": 240,
      "completedAt": "2026-12-24T10:04:00.000Z",
      "createdAt": "2026-12-24T10:04:00.000Z"
    }
  ],
  "pagination": {
    "currentPage": 1,
    "pageSize": 10,
    "totalSessions": 1,
    "totalPages": 1,
    "hasNextPage": false,
    "hasPreviousPage": false
  },
  "filters": {
    "role": null,
    "difficulty": "Intermediate",
    "skill": "Java",
    "sort": "newest"
  }
}
```

Empty history returns an empty sessions array and totalPages 0. Errors: 400 invalid query, 401 unauthorized, 429 rate limit, 500 retrieval error.

## 7. Express: analytics

### GET /api/analytics

Returns metrics from the current user's completed interviews. No query parameters are required.

- Summary average is the mean of completed session overall scores.
- Metric and skill averages are question-weighted across sessions (session averages multiplied by their question counts).
- Trend contains at most the latest 20 completed sessions, sorted chronologically for charts.
- Difficulty/role breakdowns average session scores.
- Skill insights require at least three evaluated questions in that skill; weakest skill also requires at least two eligible skills. For new users, counts are zero, unavailable numeric averages are null, breakdowns/trend are empty arrays and the three fields inside insights are null.

**200 OK — example**

```json
{
  "summary": {
    "totalInterviews": 1,
    "averageScore": 67.75,
    "bestScore": 67.75,
    "lowestScore": 67.75,
    "totalQuestionsAnswered": 3,
    "totalDurationSeconds": 240,
    "averageDurationSeconds": 240
  },
  "averageScores": {
    "clarity": 73.33,
    "relevance": 80.0,
    "correctness": 65.0,
    "completeness": 51.67
  },
  "performanceTrend": [
    {
      "id": "507f1f77bcf86cd799439014",
      "role": "Software Development Engineer",
      "difficulty": "Intermediate",
      "score": 67.75,
      "completedAt": "2026-12-24T10:04:00.000Z"
    }
  ],
  "skillPerformance": [
    {
      "skill": "DBMS",
      "totalQuestions": 1,
      "totalInterviews": 1,
      "averageScore": 74.75
    },
    {
      "skill": "Java",
      "totalQuestions": 2,
      "totalInterviews": 1,
      "averageScore": 64.25
    }
  ],
  "difficultyPerformance": [
    {
      "difficulty": "Intermediate",
      "totalInterviews": 1,
      "averageScore": 67.75
    }
  ],
  "rolePerformance": [
    {
      "role": "Software Development Engineer",
      "totalInterviews": 1,
      "averageScore": 67.75
    }
  ],
  "insights": {
    "strongestSkill": null,
    "weakestSkill": null,
    "weakestMetric": {
      "metric": "completeness",
      "averageScore": 51.67
    }
  }
}
```

Errors: 401 unauthenticated, 429 rate limit, 503 aggregation timeout, 500 analytics error.

## 8. FastAPI: internal NLP endpoints

Interactive documentation: [local Swagger UI](http://127.0.0.1:8000/docs). OpenAPI schema is available at `/openapi.json`. The endpoint-level service-key check is implemented with a header dependency.

### GET /health

Public liveness/configuration summary. Returns message, version, assessment_version, llm, model, fallback_model, fallback_configured, api_configured, scoring_weights and features. Model identifiers depend on configuration. **200 OK** even when no provider client is configured.

### GET /ready

**200 OK:** `{"status":"ready","provider_configured":true}`. **503:** `{"status":"not_ready","provider_configured":false}`. Only checks provider-client configuration, not a live inference request.

### POST /generate-questions

Send the same JSON body as Express question generation in section 4, with `X-Internal-API-Key` rather than the browser cookie. FastAPI validates the configuration and the generated content. Question text from the model is 10–1,000 characters; the service validates question count, selected skills and uniqueness before returning the final question set (same response shape as section 4).

**200 OK:** validated question set. Errors: 401 missing or invalid key, 422 schema validation error (including extra fields in the question-generation request), 502 provider failure after configured fallback, 503 provider not configured, 504 timeout, 500 internal failure.

### POST /assess

Send the request body from section 5, with the internal key. The question is optional in the Pydantic request schema but required by the handler (400 if omitted/null when configured). The patched assessment schema uses the same three difficulty values. Unlike Express, FastAPI does **not** write to MongoDB or return an attempt ID.

**200 OK — illustrative response**

```json
{
  "role": "Software Development Engineer",
  "difficulty": "Intermediate",
  "word_count": 22,
  "overall_score": 97.0,
  "scores": {
    "clarity": 95,
    "relevance": 100,
    "correctness": 100,
    "completeness": 90
  },
  "strengths": [
    "Correct contract",
    "Explains hash collisions"
  ],
  "suggestions": [
    "Give an example using HashMap.",
    "Discuss immutable keys."
  ],
  "feedback": "Accurate explanation; include a practical example."
}
```

Errors: 400 missing question, 401 invalid/missing key, 422 invalid schema, 502 provider failure, 503 unconfigured provider, 504 timeout, 500 internal error.

## 9. HTTP errors and limits

Express generally returns a JSON object with a **message** field; FastAPI uses a **detail** field (an array of validation errors for the default 422 response).

```json
{"message":"Authentication required. Please log in."}
```

```json
{"detail":"Service authentication required."}
```

| Status | Meaning and handling |
| --- | --- |
| 400 | Malformed JSON, invalid request fields, invalid IDs or incompatible configuration. Correct input before retrying. FastAPI 422 validation errors are mapped to 400 by the Express AI client. |
| 401 | Login required, invalid credentials, expired authentication or missing/invalid service key. Obtain the correct authentication; do not repeatedly retry invalid credentials. |
| 403 | Missing/untrusted Origin on Express state-changing requests. Set the exact configured frontend origin; do not weaken the check. |
| 404 | Unknown route, session not found/not owned, or referenced assessment not found. |
| 409 | Duplicate email or incompatible session attempt reuse. Check existing records. |
| 413 | Express JSON body exceeds the configured 100 KB limit. |
| 422 | Direct FastAPI schema validation error. Inspect detail. |
| 429 | Request rate exceeded. Respect Retry-After when returned. |
| 500 | Database or internal application error. Inspect sanitized logs. |
| 502 | AI provider/transport/invalid-response failure (or hosting gateway failure). |
| 503 | Dependency not ready, provider unconfigured/unavailable or analytics timeout. |
| 504 | AI service or upstream request timeout. |

Express exposes `Retry-After`, `RateLimit` and `RateLimit-Policy` through CORS. Limits configured in the middleware:

| Scope | Limit |
| --- | --- |
| Global API | 200/min per IP (GET health and readiness exempt) |
| Registration | 10/15 min per IP |
| Login | 10 unsuccessful requests/15 min per IP (successful requests skipped) |
| Question generation | 5/min per authenticated user |
| Assessment | 15/min per authenticated user |
| Session creation | 10/min per authenticated user |
| History | 60/min per authenticated user |
| Session detail | 60/min per authenticated user |
| Analytics | 20/min per authenticated user |

These are configured limits, not guaranteed distributed quotas. Default rate-limit storage is process-local; production IP-based enforcement depends on correct proxy trust configuration. Provider rate limits may differ. The Express AI client has a configured request timeout (default 120,000 ms). The Gemini SDK has its own timeout, retry and model-fallback logic.

## 10. Local API smoke test with curl

Run the three services locally first (see the root README). These manual tests can create a test account, store attempts/sessions and consume Gemini calls. Use an isolated test database and explicitly choose test credentials. Do not use real candidate information. For non-mutating regression tests, see section 11.

The commands are intended for macOS/Linux using bash or zsh. Use straight JSON quotes. The sample uses a local cookie jar and files to avoid shell quoting issues. Run each command separately and check HTTP status before proceeding.

### A. Configure URLs and test directory

```bash
BASE_URL="http://localhost:3000"
ORIGIN="http://localhost:5173"
AI_URL="http://127.0.0.1:8000"
TEST_DIR="$(mktemp -d)"
COOKIE_JAR="$TEST_DIR/cookies.txt"

curl -i "$BASE_URL/api/ready"
curl -i "$AI_URL/ready"
```

### B. Register and log in

Create `$TEST_DIR/register.json` and `$TEST_DIR/login.json` using the corresponding section 3 JSON examples (for example, open each path with `nano "$TEST_DIR/register.json"` and `nano "$TEST_DIR/login.json"`). Replace the email and password locally before executing. Use the same unique test email/password in both files.

```bash
curl -i -X POST "$BASE_URL/api/auth/register" \
  -H "Origin: $ORIGIN" \
  -H 'Content-Type: application/json' \
  --data-binary "@$TEST_DIR/register.json"

curl -i -X POST "$BASE_URL/api/auth/login" \
  -H "Origin: $ORIGIN" \
  -H 'Content-Type: application/json' \
  -c "$COOKIE_JAR" \
  --data-binary "@$TEST_DIR/login.json"

curl -i -b "$COOKIE_JAR" "$BASE_URL/api/auth/me"
```

### C. Generate questions

```bash
curl -sS -b "$COOKIE_JAR" -X POST "$BASE_URL/api/questions/generate" \
  -H "Origin: $ORIGIN" \
  -H 'Content-Type: application/json' \
  --data-binary '{"role":"Software Development Engineer","skills":["Java","DBMS"],"difficulty":"Intermediate","question_count":3}'
```

### D. Submit each answer

Create an `answer.json` file in the test directory with the section 5 request shape. Copy the actual generated question and enter an answer. Repeat for the next two questions; record the returned attempt IDs and corresponding question IDs and skills.

```bash
curl -i -b "$COOKIE_JAR" -X POST "$BASE_URL/api/assessments" \
  -H "Origin: $ORIGIN" \
  -H 'Content-Type: application/json' \
  --data-binary "@$TEST_DIR/answer.json"
```

### E. Complete the session

Create `$TEST_DIR/session.json` using section 6's example; replace the sample ObjectIds, skill labels and duration with your actual values. Check that the file is valid JSON.

```bash
python3 -m json.tool "$TEST_DIR/session.json"

curl -i -b "$COOKIE_JAR" -X POST "$BASE_URL/api/sessions" \
  -H "Origin: $ORIGIN" \
  -H 'Content-Type: application/json' \
  --data-binary "@$TEST_DIR/session.json"
```

A valid first request returns 201. Record its session ID. Repeating the same request with identical payload should return 200 with the same ID.

### F. Retrieve history, detail and analytics

```bash
curl -i -b "$COOKIE_JAR" "$BASE_URL/api/sessions?page=1&limit=10&sort=newest"

SESSION_ID="REPLACE_WITH_YOUR_RETURNED_SESSION_ID"
curl -i -b "$COOKIE_JAR" "$BASE_URL/api/sessions/$SESSION_ID"
curl -i -b "$COOKIE_JAR" "$BASE_URL/api/analytics"
```

### G. Log out and verify authorization

```bash
curl -i -b "$COOKIE_JAR" -c "$COOKIE_JAR" \
  -X POST "$BASE_URL/api/auth/logout" -H "Origin: $ORIGIN"

curl -i -b "$COOKIE_JAR" "$BASE_URL/api/auth/me"
```

The latter should return 401. Delete your temporary credential/cookie files afterwards; the test account and session remain in the test database unless you intentionally remove them there.

For direct FastAPI testing, use local Swagger UI and supply your internal key in the header field, or use the included Postman collection with a locally stored secret. Do not send secrets to public clients.

## 11. Regression testing and Postman

During this documentation phase, 50 Express regression tests and 56 FastAPI regression tests passed in the available development workspaces. The FastAPI workspace contains the earlier difficulty and transport-error fixes. The project includes separate frontend, backend and AI service test suites. The backend regression suite uses mock data and an isolated stub AI service, and the FastAPI suite mocks Gemini. These are the preferred checks before deploying changes; they avoid calling the live provider.

From the backend directory:

```bash
node --test tests/*.test.js
```

From the AI service directory with its regression suite and virtual environment installed:

```bash
python -m pytest -q
```

For manual exploration, import [the InterviewAI Postman collection](postman/InterviewAI.postman_collection.json). It includes each of the 17 routes listed above and defaults to local URLs. In Postman, set your local test email/password and internal key in a private environment (leave secrets out of exported files). Use individual requests in the order from section 10, retain cookies, edit the sample question/answer for each assessment, and copy the real attempt IDs and session ID into the session requests. Do not run the whole collection automatically; some requests write records and consume Gemini quota. No actual secrets, accounts or record IDs are bundled.

The examples describe the available source contracts, including the patched FastAPI difficulty/transport handling from the earlier testing phase. They are not a claim that every example has been rerun on the deployed instance. The live integration was tested previously with a synthetic account; the current documentation phase does not create additional live data or change code.
