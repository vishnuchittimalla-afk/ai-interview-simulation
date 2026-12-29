# InterviewAI — Project demonstration

**Live application:** https://interviewai-web-8o9k.onrender.com/

AI-driven interview simulation and response assessment using NLP. Demonstrate the application as a practice tool, not a validated hiring assessment.

## 90–120-second recruiter demo

| Time | Screen | What to demonstrate |
| --- | --- | --- |
| 0–12 s | Home | “InterviewAI helps candidates practice role-specific technical interviews and identify knowledge gaps.” |
| 12–25 s | Login and setup | Use a demo account. Select Software Development Engineer, Java and DBMS, Intermediate, three questions. Explain that the AI service generates questions for these settings. |
| 25–50 s | Interview | Show the generated question, answer textbox, progress, and submission. Submit a short technical answer. In a recorded demo, cut repeated waits between questions; never imply that edited timing is measured latency. |
| 50–72 s | Results | Show the overall score, metric breakdown, skill performance, and an expanded question with strengths, improvement suggestions, and feedback. |
| 72–91 s | History and analytics | Open prior sessions; demonstrate a history filter. Show trend, skill scores, and areas to revise. |
| 91–110 s | Architecture | “React calls Express, which handles authentication and persistence. Express calls a separate FastAPI service for Gemini-based question generation and structured answer assessment. Scores are aggregated by explicit weights; MongoDB Atlas stores session records.” |

Scoring: correctness 35%, relevance 25%, clarity 20%, completeness 20%. Scores are AI evaluations and can vary. The weighting calculation itself is deterministic given the four input scores.

For the live demonstration, allow time for Render cold starts and Gemini calls. Use a pre-existing demo account if available; don't display its password or real candidate data.

## Screenshots to capture

Create the following PNG files in `docs/screenshots/`. Capture the running application, not mockup artwork. Local synthetic-data screenshots are suitable for illustrating the UI, but label them as such.

| Filename | Capture |
| --- | --- |
| `01-home.png` | Homepage with no real personal data |
| `02-login.png` | Blank login form, no credentials |
| `03-setup.png` | Skills Java and DBMS, Intermediate, three questions selected |
| `04-interview.png` | First question with a substantive answer entered |
| `05-results.png` | Overall score and metric/skill breakdown |
| `06-question-feedback.png` | Expanded question card with feedback and suggestions |
| `07-history.png` | Several completed demo sessions and filtering controls |
| `08-analytics.png` | Trend chart, skill comparison, metric averages and insights |

### Option A — Capture manually (recommended for the public portfolio)

1. Open the deployed application in a clean browser window. Use a dedicated demo account; sign in without recording credentials.
2. Configure a three-question interview. Take the setup screenshot before generating questions.
3. Answer the generated questions in your own words. Do not paste the question itself or use AI-generated marks as proof of objective ability.
4. Complete the interview. Capture results, one expanded question, history, and analytics. The analytics trend is more useful if you have at least three completed demo sessions; do not create extra sessions merely to inflate a score.
5. On macOS use Shift+Command+4 for a clean region capture. Use the browser's full-page screenshot feature for long results or analytics pages. Save/rename the files using the names above. Review screenshots for clipping, personal details, API keys, passwords, and browser debug information.

### Option B — Automated local screenshots (optional, no live calls)

The included `docs/scripts/capture_demo.py` serves the **real production-built frontend** via a temporary localhost HTTP server and intercepts API requests with synthetic data. This shows actual UI behavior with a fixture login, three mock assessments, and three seeded historic sessions. It never calls the deployed backend, Gemini or MongoDB. Fixture scores and timestamps are illustrative, not independently measured AI responses.

From the repository root on your Mac:

```bash
(cd frontend && VITE_API_BASE_URL='' npm run build)
python3 -m venv /tmp/interviewai-demo-venv
/tmp/interviewai-demo-venv/bin/python -m pip install playwright
/tmp/interviewai-demo-venv/bin/python -m playwright install chromium
/tmp/interviewai-demo-venv/bin/python docs/scripts/capture_demo.py
```

## Final review

- [ ] Public app opens.
- [ ] Interview generation, assessment, session save and analytics work.
- [ ] Screenshot data source (live demo or local fixture) disclosed.
- [ ] No secrets or real user information shown.
- [ ] README images render on GitHub.
- [ ] Screen recording, if made, has understandable narration and no secrets.
