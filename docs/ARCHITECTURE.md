# InterviewAI — System Design

This document describes the architecture of **AI-Driven Interview Simulation and Response Assessment Using NLP**, based on the shared React, Express, FastAPI and Mongoose source. It is a technical companion to the root README.

## 1. System architecture

[PNG version](diagrams/system-architecture.png)

```mermaid
flowchart LR
    U["Candidate<br/>Web browser"]
    subgraph Web["Render · InterviewAI web service"]
        FE["React + Vite<br/>Compiled frontend"]
        BE["Node.js + Express<br/>Authentication · validation · REST API"]
        FE <-->|"Same-origin HTTPS /api/*"| BE
    end
    subgraph NLP["Render · InterviewAI NLP service"]
        AI["Python + FastAPI<br/>Prompt construction · structured response validation"]
    end
    DB[("MongoDB Atlas<br/>Users · attempts · sessions")]
    GM["Google Gemini API<br/>Primary and fallback models"]
    U <-->|HTTPS| FE
    BE <-->|"Mongoose read/write"| DB
    BE <-->|"HTTPS · X-Internal-API-Key"| AI
    AI <-->|"Structured JSON generation"| GM
```

### Responsibilities

| Component | Responsibilities |
| --- | --- |
| Browser / React | Interview setup, question display, answer submission, results, interview history and charts. |
| Express | User registration/login, cookie authentication, origin and input validation, rate limiting, internal API requests, ownership checks, database persistence and session aggregation. |
| FastAPI | Generate questions per selected skills and difficulty, construct assessment prompts, call Gemini, validate structured model responses and calculate weighted scores. |
| Gemini API | Return generated questions or rubric scores and natural-language feedback. |
| MongoDB Atlas | Persist users, individual assessments and completed interview sessions. |

The production web service serves the compiled frontend and Express API from the same origin. The React code is delivered to and executes in the candidate's browser. The separate AI service does not communicate directly with the browser or database. Express sends its internal API credential to FastAPI; the Gemini API key remains on the AI service. Readiness endpoints are `/api/ready` and `/ready` respectively. Readiness does not prove successful live AI generation.

**Deployment:** [Web application](https://interviewai-web-8o9k.onrender.com/) · [NLP service readiness](https://interviewai-nlp.onrender.com/ready).

## 2. Database relationships

[PNG version](diagrams/database-relationships.png)

This is a logical document-model ER diagram, not a relational SQL schema. Mongoose ObjectId references describe application-level relationships between MongoDB collections.

```mermaid
erDiagram
    USER ||--o{ INTERVIEW_ATTEMPT : owns
    USER ||--o{ INTERVIEW_SESSION : owns
    INTERVIEW_SESSION o|--|{ INTERVIEW_ATTEMPT : references

    USER {
        ObjectId _id PK
        string name
        string email UK
        string passwordHash
        date createdAt
        date updatedAt
    }

    INTERVIEW_ATTEMPT {
        ObjectId _id PK
        ObjectId userId FK
        string role
        string difficulty
        string question
        string answer
        int wordCount
        number overallScore
        object scores
        string_array strengths
        string_array suggestions
        string suggestion
        string feedback
        string assessmentVersion
        date createdAt
        date updatedAt
    }

    INTERVIEW_SESSION {
        ObjectId _id PK
        ObjectId userId FK
        string role
        string_array skills
        string difficulty
        int questionCount
        int answeredCount
        string status
        number overallScore
        object averageScores
        object_array skillPerformance
        object_array attempts
        int durationSeconds
        string sessionVersion
        date completedAt
        date createdAt
        date updatedAt
    }
```

### Embedded subdocuments

| Parent field | Shape |
| --- | --- |
| `InterviewAttempt.scores` | clarity, relevance, correctness, completeness (each 0–100) |
| `InterviewSession.averageScores` | Same four metrics, averaged over saved attempts |
| `InterviewSession.skillPerformance[]` | skill, questionCount, averageScore (null when no question for the skill) |
| `InterviewSession.attempts[]` | attemptId (ObjectId → InterviewAttempt), questionId, skill |

### Cardinality and integrity

- A user may own zero or many attempts and zero or many completed sessions. Each attempt/session belongs to one user.
- A completed session references exactly its configured number of attempts: **3, 5 or 10**. Every question must be answered to create the session.
- An individual assessment may exist without any completed session (e.g., the candidate leaves an interview midway), or be referenced by at most one completed session.
- `InterviewSession.attempts.attemptId` has a unique multikey index to prevent the same attempt being used across different sessions; the controller also rejects duplicate attempt IDs within a request.
- `User.email` is unique. The user-ownership checks in the API protect personal data. History indexes support retrieval by user and date.
- There is no separate question collection in this design: generated questions are held in the frontend during an interview; their text is persisted with each assessment. The skill/question sequence is stored in the session's attempt references.
- `suggestion` is retained for frontend compatibility; `suggestions` stores the two improvement suggestions.

## 3. Interview workflow

[PNG version](diagrams/interview-workflow.png)

```mermaid
flowchart TD
    Start([Open InterviewAI]) --> Auth[Register if needed and log in]
    Auth --> Setup["Select role, skills,<br/>difficulty and question count"]
    Setup --> Generate["POST /api/questions/generate"]
    Generate --> Q[Display current question]
    Q --> A[Enter and submit answer]
    A --> Assess["POST /api/assessments<br/>Evaluate and save individual attempt"]
    Assess --> OK{"Assessment saved?"}
    OK -->|No| Err["Show error and allow retry"]
    Err --> A
    OK -->|Yes| Done{"All questions answered?"}
    Done -->|No| Q
    Done -->|Yes| Save["POST /api/sessions<br/>Validate references and aggregate scores"]
    Save --> Saved{"Session saved?"}
    Saved -->|No| Retry["Show session error<br/>Retry with pending session data"]
    Retry --> Save
    Saved -->|Yes| Results["Display overall score, feedback<br/>and skill-wise performance"]
    Results --> History[Interview history]
    Results --> Analytics[Performance analytics]
```

Individual assessments are stored as answers are submitted. The completed session is created only after all questions have been assessed. If saving the session fails, the frontend can retry the pending session payload without assessing every answer again.

## 4. Answer-assessment sequence

[PNG version](diagrams/assessment-sequence.png)

```mermaid
sequenceDiagram
    actor Candidate
    participant UI as React
    participant API as Express
    participant NLP as FastAPI
    participant LLM as Gemini
    participant DB as MongoDB

    Candidate->>UI: Submit answer
    UI->>API: POST /api/assessments (auth cookie)
    API->>API: Authenticate, validate input, rate-limit
    API->>NLP: POST /assess (internal API key)
    NLP->>NLP: Authenticate service and construct prompt
    NLP->>LLM: Request structured assessment JSON
    alt Primary succeeds
        LLM-->>NLP: Scores, strengths, suggestions, feedback
    else Eligible error or invalid output
        NLP->>LLM: Try configured fallback model
        LLM-->>NLP: Structured JSON or error
    end
    alt Valid assessment
        NLP->>NLP: Validate JSON and calculate weighted score
        NLP-->>API: Assessment response
        API->>API: Validate response
        API->>DB: Insert InterviewAttempt for authenticated user
        DB-->>API: Saved attempt ID
        API-->>UI: 201 Created with assessment
        UI-->>Candidate: Advance question or begin session save
    else AI failure
        NLP-->>API: Error (for example 502 or 504)
        API-->>UI: Error response
        UI-->>Candidate: Show error and allow retry
    end
```

The diagram shows the primary path and representative AI failure handling; the API can also fail earlier on authentication, validation or rate limits, or later on database writes. Those errors do not return a successful saved assessment.

## 5. Scoring and session aggregation

The AI service validates metric scores in the range 0–100. It computes the following deterministic weighted score rather than using an LLM-supplied combined score:

```text
overall_score = round(
    0.35 × correctness
  + 0.25 × relevance
  + 0.20 × clarity
  + 0.20 × completeness,
  2
)
```

The Express session controller reads the persisted attempts belonging to the authenticated user, verifies the references and uses `calculateSessionPerformance` in `backend/utils/sessionUtils.js` to derive the overall arithmetic mean, four metric averages and per-skill averages. A repeated matching session request can return the existing session; incompatible reuse of assessment references returns a conflict.

## 6. Implementation references

| Design area | Source path |
| --- | --- |
| React page navigation | `frontend/src/App.jsx` |
| Interview submission and session retry | `frontend/src/pages/Interview.jsx` |
| Frontend API clients | `frontend/src/services/interviewApi.js`, `frontend/src/services/authApi.js` |
| Express routes and assessment storage | `backend/app.js` |
| Service-to-service HTTP client | `backend/services/aiService.js` |
| Session validation and persistence | `backend/controllers/sessionController.js` |
| Session score aggregation | `backend/utils/sessionUtils.js` |
| Database models | `backend/models/User.js`, `InterviewAttempt.js`, `InterviewSession.js` |
| Performance analytics | `backend/controllers/analyticsController.js` |
| FastAPI routes | `ai-service/app/main.py` |
| LLM integration | `ai-service/app/gemini_service.py` |
| Scoring and question generation | `ai-service/app/assessment_service.py`, `ai-service/app/question_generator.py` |
| Validation and internal authentication | `ai-service/app/schemas.py`, `ai-service/app/security.py` |

These diagrams reflect the shared source implementation and previously verified deployment topology, rather than a new live database inspection. They describe the current design, not a claim of production-scale throughput or guaranteed model accuracy.
