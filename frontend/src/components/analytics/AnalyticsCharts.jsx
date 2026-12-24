
import {
  ResponsiveContainer,
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Cell,
} from "recharts";

import {
  formatScore,
  formatShortDate,
  getScoreColor,
  METRIC_LABELS,
} from "../../utils/analyticsUtils";

// ==========================================
// REUSABLE CHART CONTAINER
// ==========================================

function ChartPanel({
  title,
  description,
  children,
}) {
  return (
    <section className="analytics-panel">
      <div className="analytics-panel-heading">
        <h2>{title}</h2>
        <p>{description}</p>
      </div>

      {children}
    </section>
  );
}

// ==========================================
// EMPTY CHART STATE
// ==========================================

function EmptyChart() {
  return (
    <div className="analytics-chart-empty">
      Not enough assessment data available.
    </div>
  );
}

// ==========================================
// CUSTOM PERFORMANCE TOOLTIP
// ==========================================

function PerformanceTooltip({
  active,
  payload,
}) {
  if (!active || !payload?.length) {
    return null;
  }

  const interview = payload[0].payload;

  return (
    <div className="analytics-tooltip">
      <strong>
        Interview {interview.number}
      </strong>

      <p>{interview.date}</p>

      <p>{interview.role}</p>

      <p>{interview.difficulty}</p>

      <p className="analytics-tooltip-score">
        Score: {formatScore(interview.score)}/100
      </p>
    </div>
  );
}

// ==========================================
// PERFORMANCE TREND CHART
// ==========================================

export function PerformanceTrend({
  interviews = [],
}) {
  const chartData = interviews.map(
    (interview, index) => ({
      ...interview,
      number: index + 1,
      date: formatShortDate(
        interview.completedAt
      ),
    })
  );

  return (
    <ChartPanel
      title="Performance Trend"
      description="Assessment scores from your latest 20 completed interviews."
    >
      {chartData.length === 0 ? (
        <EmptyChart />
      ) : (
        <>
          <div className="analytics-chart">
            <ResponsiveContainer
              width="100%"
              height="100%"
            >
              <LineChart
                data={chartData}
                margin={{
                  top: 15,
                  right: 20,
                  left: -15,
                  bottom: 10,
                }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="#e2e8f0"
                  vertical={false}
                />

                <XAxis
                  dataKey="number"
                  tick={{ fontSize: 12 }}
                  tickFormatter={(value) =>
                    `#${value}`
                  }
                />

                <YAxis
                  domain={[0, 100]}
                  ticks={[0, 25, 50, 75, 100]}
                  tick={{ fontSize: 12 }}
                />

                <Tooltip
                  content={<PerformanceTooltip />}
                />

                <Line
                  type="linear"
                  dataKey="score"
                  stroke="#15803d"
                  strokeWidth={3}
                  dot={{
                    r: 4,
                    fill: "#15803d",
                  }}
                  activeDot={{ r: 7 }}
                  isAnimationActive={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>

          <p className="analytics-chart-note">
            Scores may vary with interview difficulty,
            role and selected skills.
          </p>
        </>
      )}
    </ChartPanel>
  );
}

// ==========================================
// SKILL PERFORMANCE
// ==========================================

export function SkillPerformance({
  skills = [],
}) {
  return (
    <ChartPanel
      title="Skill-wise Performance"
      description="Question-weighted scores across your assessed technical skills."
    >
      {skills.length === 0 ? (
        <EmptyChart />
      ) : (
        <div className="analytics-skill-list">
          {skills.map((skill) => (
            <div
              className="analytics-skill-row"
              key={skill.skill}
            >
              <div className="analytics-skill-header">
                <strong>{skill.skill}</strong>

                <span
                  style={{
                    color: getScoreColor(
                      skill.averageScore
                    ),
                  }}
                >
                  {formatScore(
                    skill.averageScore
                  )}/100
                </span>
              </div>

              <div
                className="analytics-progress-track"
                role="progressbar"
                aria-label={`${skill.skill} score`}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={skill.averageScore}
              >
                <div
                  className="analytics-progress-fill"
                  style={{
                    width: `${skill.averageScore}%`,
                    backgroundColor: getScoreColor(
                      skill.averageScore
                    ),
                  }}
                />
              </div>

              <p className="analytics-skill-meta">
                {skill.totalQuestions} questions
                {" · "}
                {skill.totalInterviews} interviews
              </p>
            </div>
          ))}
        </div>
      )}
    </ChartPanel>
  );
}

// ==========================================
// ASSESSMENT METRICS CHART
// ==========================================

export function AssessmentMetrics({
  averageScores,
}) {
  const chartData = Object.entries(
    METRIC_LABELS
  )
    .map(([key, label]) => ({
      metric: label,
      score: averageScores?.[key],
    }))
    .filter((item) =>
      Number.isFinite(item.score)
    );

  return (
    <ChartPanel
      title="Assessment Metrics"
      description="Average performance across the four evaluation dimensions."
    >
      {chartData.length === 0 ? (
        <EmptyChart />
      ) : (
        <>
          <div className="analytics-chart">
            <ResponsiveContainer
              width="100%"
              height="100%"
            >
              <BarChart
                data={chartData}
                margin={{
                  top: 15,
                  right: 10,
                  left: -15,
                  bottom: 20,
                }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="#e2e8f0"
                />

                <XAxis
                  dataKey="metric"
                  tick={{ fontSize: 10 }}
                  interval={0}
                />

                <YAxis
                  domain={[0, 100]}
                  ticks={[0, 25, 50, 75, 100]}
                  tick={{ fontSize: 12 }}
                />

                <Tooltip
                  formatter={(value) => [
                    `${formatScore(value)}/100`,
                    "Average score",
                  ]}
                />

                <Bar
                  dataKey="score"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={60}
                  isAnimationActive={false}
                >
                  {chartData.map((item) => (
                    <Cell
                      key={item.metric}
                      fill={getScoreColor(
                        item.score
                      )}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="analytics-metric-values">
            {chartData.map((item) => (
              <div key={item.metric}>
                <span>{item.metric}</span>
                <strong>
                  {formatScore(item.score)}
                </strong>
              </div>
            ))}
          </div>
        </>
      )}
    </ChartPanel>
  );
}

// ==========================================
// DIFFICULTY PERFORMANCE CHART
// ==========================================

export function DifficultyPerformance({
  difficulties = [],
}) {
  const difficultyOrder = [
    "Beginner",
    "Intermediate",
    "Advanced",
  ];

  const chartData = [...difficulties].sort(
    (first, second) =>
      difficultyOrder.indexOf(first.difficulty) -
      difficultyOrder.indexOf(second.difficulty)
  );

  return (
    <ChartPanel
      title="Difficulty-wise Performance"
      description="Average interview scores grouped by difficulty level."
    >
      {chartData.length === 0 ? (
        <EmptyChart />
      ) : (
        <>
          <div className="analytics-chart">
            <ResponsiveContainer
              width="100%"
              height="100%"
            >
              <BarChart
                data={chartData}
                margin={{
                  top: 15,
                  right: 10,
                  left: -15,
                  bottom: 15,
                }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="#e2e8f0"
                  vertical={false}
                />

                <XAxis
                  dataKey="difficulty"
                  tick={{ fontSize: 11 }}
                />

                <YAxis
                  domain={[0, 100]}
                  ticks={[0, 25, 50, 75, 100]}
                  tick={{ fontSize: 12 }}
                />

                <Tooltip
                  formatter={(value) => [
                    `${formatScore(value)}/100`,
                    "Average score",
                  ]}
                />

                <Bar
                  dataKey="averageScore"
                  fill="#15803d"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={70}
                  isAnimationActive={false}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="analytics-metric-values">
            {chartData.map((item) => (
              <div key={item.difficulty}>
                <span>{item.difficulty}</span>
                <strong>
                  {item.totalInterviews} interviews
                </strong>
              </div>
            ))}
          </div>
        </>
      )}
    </ChartPanel>
  );
}

// ==========================================
// ROLE PERFORMANCE TABLE
// ==========================================

export function RolePerformance({
  roles = [],
}) {
  return (
    <ChartPanel
      title="Role-wise Performance"
      description="Compare your assessment results across different job roles."
    >
      {roles.length === 0 ? (
        <EmptyChart />
      ) : (
        <div className="analytics-table-wrapper">
          <table className="analytics-table">
            <thead>
              <tr>
                <th>Job Role</th>
                <th>Interviews</th>
                <th>Average Score</th>
              </tr>
            </thead>

            <tbody>
              {roles.map((role) => (
                <tr key={role.role}>
                  <td>{role.role}</td>

                  <td>{role.totalInterviews}</td>

                  <td>
                    <strong
                      style={{
                        color: getScoreColor(
                          role.averageScore
                        ),
                      }}
                    >
                      {formatScore(
                        role.averageScore
                      )}/100
                    </strong>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </ChartPanel>
  );
}
