import { getState, syncStorage } from "./storage.js";
import { animateNumber, prefersReducedMotion } from "./animations.js";
import {
  SUBJECT_PALETTE,
  addDays,
  confidencePips,
  escapeHTML,
  formatDate,
  formatDuration,
  formatRelativeDate,
  getSubjectColor,
  getSubjectColorMap,
  getSubjectInitial,
  parseISODate,
  pluralize,
  refreshIcons,
  toISODate,
} from "./utils.js";

const charts = {};
const weekdayFormatter = new Intl.DateTimeFormat("en-US", { weekday: "short" });
const weekdayLongFormatter = new Intl.DateTimeFormat("en-US", { weekday: "long" });
const monthDayFormatter = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" });
const dayNumberFormatter = new Intl.DateTimeFormat("en-US", { day: "numeric" });
const timeFormatter = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit" });
const chartAnimationDuration = prefersReducedMotion ? 0 : 650;

function setText(id, value) {
  const node = document.getElementById(id);
  if (node) node.textContent = value;
}

function setHTML(id, value) {
  const node = document.getElementById(id);
  if (node) node.innerHTML = value;
}

function sumMinutes(sessions) {
  return sessions.reduce((total, session) => total + Number(session.minutes || 0), 0);
}

function getWeekStart(date = new Date()) {
  const start = new Date(date);
  start.setHours(0, 0, 0, 0);
  const offset = (start.getDay() + 6) % 7;
  start.setDate(start.getDate() - offset);
  return start;
}

function getWeekRange(date = new Date()) {
  const start = getWeekStart(date);
  const end = addDays(start, 6);
  return { start, end, startISO: toISODate(start), endISO: toISODate(end) };
}

function formatWeekRange(start, end) {
  if (start.getMonth() === end.getMonth()) {
    return `${monthDayFormatter.format(start)} – ${dayNumberFormatter.format(end)}`;
  }
  return `${monthDayFormatter.format(start)} – ${monthDayFormatter.format(end)}`;
}

function getSubjectStats(sessions) {
  const map = new Map();

  sessions.forEach((session) => {
    const entry = map.get(session.subject) || {
      subject: session.subject,
      minutes: 0,
      sessions: 0,
      confidenceTotal: 0,
      lastDate: session.date,
    };

    entry.minutes += Number(session.minutes || 0);
    entry.sessions += 1;
    entry.confidenceTotal += Number(session.confidence || 0);
    if (session.date > entry.lastDate) entry.lastDate = session.date;
    map.set(session.subject, entry);
  });

  return [...map.values()]
    .map((entry) => ({
      ...entry,
      avgConfidence: entry.sessions ? entry.confidenceTotal / entry.sessions : 0,
    }))
    .sort((a, b) => b.minutes - a.minutes || a.subject.localeCompare(b.subject));
}

function getWeakestSubject(stats) {
  return [...stats].sort(
    (a, b) => a.avgConfidence - b.avgConfidence || a.sessions - b.sessions,
  )[0] || null;
}

function getStrongestSubject(stats) {
  return [...stats].sort(
    (a, b) => b.avgConfidence - a.avgConfidence || b.minutes - a.minutes,
  )[0] || null;
}

function getCurrentStreak(sessions) {
  const dates = new Set(sessions.map((session) => session.date));
  let cursor = new Date();
  cursor.setHours(12, 0, 0, 0);

  if (!dates.has(toISODate(cursor))) cursor = addDays(cursor, -1);

  let streak = 0;
  while (dates.has(toISODate(cursor))) {
    streak += 1;
    cursor = addDays(cursor, -1);
  }

  return streak;
}

function getLongestStreak(sessions) {
  const dates = [...new Set(sessions.map((session) => session.date))].sort();
  let best = 0;
  let current = 0;
  let previous = null;

  dates.forEach((value) => {
    const date = parseISODate(value);
    if (!date) return;

    if (previous && toISODate(addDays(previous, 1)) === value) {
      current += 1;
    } else {
      current = 1;
    }

    best = Math.max(best, current);
    previous = date;
  });

  return best;
}

function getBestWeekday(sessions) {
  if (!sessions.length) return null;

  const totals = Array.from({ length: 7 }, () => 0);
  sessions.forEach((session) => {
    const date = parseISODate(session.date);
    if (date) totals[date.getDay()] += Number(session.minutes || 0);
  });

  const bestIndex = totals.indexOf(Math.max(...totals));
  if (totals[bestIndex] <= 0) return null;

  const marker = new Date(2024, 0, 7 + bestIndex);
  return {
    name: weekdayLongFormatter.format(marker),
    minutes: totals[bestIndex],
  };
}

function getActiveSubjectStats(stats) {
  const cutoff = toISODate(addDays(new Date(), -13));
  return stats.filter((subject) => subject.lastDate >= cutoff);
}

function getTopSubject(stats) {
  return stats[0] || null;
}

function getDistribution(stats, colorMap) {
  const visible = stats.slice(0, 5).map((subject, index) => ({
    subject: subject.subject,
    minutes: subject.minutes,
    color:
      colorMap.get(subject.subject) ||
      SUBJECT_PALETTE[index % SUBJECT_PALETTE.length],
  }));

  const rest = stats.slice(5);
  const restMinutes = rest.reduce((total, subject) => total + subject.minutes, 0);

  if (restMinutes > 0) {
    visible.push({ subject: "Other", minutes: restMinutes, color: "#64748B" });
  }

  return visible;
}

function buildAlerts({ sessions, weakest, streak, weeklyMinutes, weeklyGoal, activeSubjects }) {
  if (!sessions.length) {
    return [
      {
        tone: "neutral",
        icon: "sparkles",
        title: "Your first sprint is waiting",
        text: "Log a session to unlock personal insights, focus patterns and smart alerts.",
      },
    ];
  }

  const alerts = [];
  const todaySessions = sessions.filter((session) => session.date === toISODate(new Date()));
  const todayMinutes = sumMinutes(todaySessions);

  if (weakest && weakest.avgConfidence <= 3.2) {
    alerts.push({
      tone: "warning",
      icon: "triangle-alert",
      title: `${weakest.subject} could use a refresher`,
      text: `Average confidence is ${weakest.avgConfidence.toFixed(1)}/5 across ${pluralize(weakest.sessions, "session")}. A short review may sharpen it.`,
    });
  }

  if (todaySessions.length) {
    alerts.push({
      tone: "positive",
      icon: "circle-check",
      title: "Today is already in motion",
      text: `${formatDuration(todayMinutes)} focused across ${pluralize(todaySessions.length, "session")}. That is momentum worth protecting.`,
    });
  } else {
    alerts.push({
      tone: "info",
      icon: "alarm-clock",
      title: "No session logged today",
      text: "A 25-minute sprint is enough to keep your streak and attention moving.",
    });
  }

  if (streak >= 3) {
    alerts.push({
      tone: "positive",
      icon: "flame",
      title: `${streak}-day streak alive`,
      text: "Consistency is becoming your advantage. One focused block keeps the chain intact.",
    });
  } else if (weeklyMinutes >= weeklyGoal * 0.8) {
    alerts.push({
      tone: "positive",
      icon: "target",
      title: "Weekly goal in reach",
      text: `${Math.min(100, Math.round((weeklyMinutes / weeklyGoal) * 100))}% of your weekly focus goal is complete.`,
    });
  } else if (activeSubjects.length >= 3) {
    alerts.push({
      tone: "info",
      icon: "layers-3",
      title: "A healthy subject mix",
      text: `You have studied ${pluralize(activeSubjects.length, "subject")} in the last 14 days. Variety is keeping your learning balanced.`,
    });
  }

  return alerts.slice(0, 3);
}

function updateDate() {
  setText("today-date", formatDate(toISODate(new Date())));
}

function updateTime() {
  setText("live-time", timeFormatter.format(new Date()));
}

function updateYear() {
  document.querySelectorAll("[data-year]").forEach((node) => {
    node.textContent = String(new Date().getFullYear());
  });
}

function updateHero({ weeklyMinutes, weeklyGoal, weeklyProgress, streak, topWeekSubject, weekSessionCount, hasSample }) {
  const ring = document.getElementById("hero-progress-ring");
  const circumference = 2 * Math.PI * 76;

  if (ring) {
    ring.style.strokeDasharray = String(circumference);
    ring.style.strokeDashoffset = String(circumference * (1 - weeklyProgress / 100));
  }

  animateNumber(document.getElementById("hero-progress-percent"), weeklyProgress, {
    duration: 1000,
  });
  setText("hero-progress-goal", `${weeklyMinutes} of ${weeklyGoal} min`);
  setText("hero-total-time", formatDuration(weeklyMinutes));
  setText("hero-streak", String(streak));
  setText("hero-top-subject", topWeekSubject || "—");
  setText("hero-session-count", String(weekSessionCount));

  const sampleChip = document.getElementById("hero-sample-chip");
  const demoNotice = document.getElementById("demo-notice");
  if (sampleChip) sampleChip.hidden = !hasSample;
  if (demoNotice) demoNotice.hidden = !hasSample;
}

function updateStats({ sessions, totalMinutes, weeklyMinutes, weeklyGoal, weeklyProgress, activeSubjects, streak, longestStreak }) {
  animateNumber(document.getElementById("stat-total-hours"), totalMinutes / 60, {
    duration: 1000,
    format: (value) => {
      const hours = value.toFixed(1);
      return hours.endsWith(".0") ? hours.slice(0, -2) : hours;
    },
  });
  setText("stat-total-sessions", pluralize(sessions.length, "session"));

  animateNumber(document.getElementById("stat-weekly-percent"), weeklyProgress, {
    duration: 1000,
  });
  setText("stat-weekly-minutes", `${weeklyMinutes} / ${weeklyGoal} min`);

  const weeklyBar = document.getElementById("stat-weekly-bar");
  if (weeklyBar) weeklyBar.style.width = `${weeklyProgress}%`;

  animateNumber(document.getElementById("stat-active-subjects"), activeSubjects.length, {
    duration: 850,
  });

  const activeNames = activeSubjects.map((subject) => subject.subject);
  let activeHint = "No recent study";
  if (activeNames.length === 1) activeHint = activeNames[0];
  if (activeNames.length === 2) activeHint = activeNames.join(" · ");
  if (activeNames.length > 2) activeHint = `${activeNames.slice(0, 2).join(" · ")} +${activeNames.length - 2}`;
  setText("stat-active-subject-hint", activeHint);

  animateNumber(document.getElementById("stat-streak"), streak, { duration: 850 });
  setText("stat-best-streak", `Best ${pluralize(longestStreak, "day")}`);
}

function renderWeakest(weakest, colorMap) {
  const chip = document.getElementById("weakest-chip");
  const cta = document.getElementById("weakest-cta");
  const mark = document.getElementById("weakest-mark");
  const bar = document.getElementById("weakest-bar");

  if (!weakest) {
    setText("weakest-name", "Not enough data");
    setText("weakest-meta", "Log a few sessions to reveal your focus gap.");
    setText("weakest-score", "— / 5");
    setText("weakest-tip", "A little deliberate practice turns a weak spot into a strength.");
    if (mark) {
      mark.textContent = "—";
      mark.style.setProperty("--mark", "#64748B");
    }
    if (bar) bar.style.width = "0%";
    if (chip) chip.hidden = true;
    if (cta) {
      delete cta.dataset.subject;
      cta.removeAttribute("aria-label");
    }
    return;
  }

  setText("weakest-name", weakest.subject);
  setText(
    "weakest-meta",
    `${pluralize(weakest.sessions, "session")} · Last studied ${formatDate(weakest.lastDate)}`,
  );
  setText("weakest-score", `${weakest.avgConfidence.toFixed(1)} / 5`);

  const tip =
    weakest.avgConfidence <= 2
      ? "Start with a short, low-pressure review and rate your confidence again."
      : weakest.avgConfidence <= 3.5
        ? "A focused review could turn this into a reliable strength."
        : "Your confidence is trending well. Keep reinforcing it.";

  setText("weakest-tip", tip);

  if (mark) {
    mark.textContent = getSubjectInitial(weakest.subject);
    mark.style.setProperty(
      "--mark",
      colorMap.get(weakest.subject) || getSubjectColor(weakest.subject),
    );
  }
  if (bar) bar.style.width = `${(weakest.avgConfidence / 5) * 100}%`;
  if (chip) chip.hidden = weakest.avgConfidence >= 4;
  if (cta) {
    cta.dataset.subject = weakest.subject;
    cta.setAttribute("aria-label", `Add a session for ${weakest.subject}`);
  }
}

function renderAlerts(alerts) {
  const container = document.getElementById("smart-alerts");
  if (!container) return;

  container.innerHTML = alerts
    .map(
      (alert) => `
        <article class="alert-item alert-item--${alert.tone}">
          <span class="alert-item__icon"><i data-lucide="${alert.icon}" aria-hidden="true"></i></span>
          <div>
            <strong>${escapeHTML(alert.title)}</strong>
            <p>${escapeHTML(alert.text)}</p>
          </div>
        </article>
      `,
    )
    .join("");
}

function renderRecent(sessions, colorMap) {
  const list = document.getElementById("recent-sessions");
  const empty = document.getElementById("recent-empty");
  if (!list || !empty) return;

  const recent = sessions.slice(0, 4);
  empty.hidden = recent.length > 0;

  list.innerHTML = recent
    .map(
      (session) => `
        <article class="recent-item">
          <span class="subject-mark" style="--mark: ${colorMap.get(session.subject) || getSubjectColor(session.subject)}" aria-hidden="true">${getSubjectInitial(session.subject)}</span>
          <div class="recent-item__copy">
            <strong>${escapeHTML(session.subject)}</strong>
            <span>${formatRelativeDate(session.date)} · ${formatDuration(session.minutes)}</span>
          </div>
          <span class="confidence-pips" role="img" aria-label="Confidence ${session.confidence} out of 5">${confidencePips(session.confidence)}</span>
          <div class="recent-item__actions">
            <button class="icon-button icon-button--sm" type="button" data-action="edit-session" data-id="${escapeHTML(session.id)}" aria-label="Edit ${escapeHTML(session.subject)} session">
              <i data-lucide="pencil" aria-hidden="true"></i>
            </button>
            <button class="icon-button icon-button--sm icon-button--danger" type="button" data-action="delete-session" data-id="${escapeHTML(session.id)}" aria-label="Delete ${escapeHTML(session.subject)} session">
              <i data-lucide="trash-2" aria-hidden="true"></i>
            </button>
          </div>
        </article>
      `,
    )
    .join("");
}

function updateAnalytics({ sessions, stats, weakest, strongest, averageConfidence, streak }) {
  const averageSession = sessions.length ? sumMinutes(sessions) / sessions.length : 0;
  const bestDay = getBestWeekday(sessions);

  setText("analytics-avg-session", sessions.length ? formatDuration(averageSession) : "—");
  setText(
    "analytics-avg-session-note",
    sessions.length ? `${pluralize(sessions.length, "session")} analyzed` : "No sessions yet",
  );
  setText("analytics-best-day", bestDay?.name || "—");
  setText(
    "analytics-best-day-note",
    bestDay ? `${formatDuration(bestDay.minutes)} logged` : "No sessions yet",
  );
  setText("analytics-avg-confidence", sessions.length ? `${averageConfidence.toFixed(1)} / 5` : "—");
  setText(
    "analytics-confidence-note",
    sessions.length ? `${pluralize(sessions.length, "rating")} collected` : "No sessions yet",
  );
  setText("analytics-strongest", strongest?.subject || "—");
  setText(
    "analytics-strongest-note",
    strongest ? `${strongest.avgConfidence.toFixed(1)} / 5 average` : "No sessions yet",
  );

  const badge = document.getElementById("analytics-badge");
  if (badge) {
    badge.innerHTML = sessions.length
      ? `<i data-lucide="bar-chart-3" aria-hidden="true"></i>${pluralize(sessions.length, "session")} analyzed`
      : '<i data-lucide="bar-chart-3" aria-hidden="true"></i>Awaiting data';
  }

  const insight = document.getElementById("analytics-insight");
  if (!insight) return;

  const title = insight.querySelector("strong");
  const copy = insight.querySelector("p");
  const chip = document.getElementById("analytics-insight-chip");
  const topSubject = getTopSubject(stats);

  if (!sessions.length) {
    insight.classList.remove("insight-strip--warning");
    if (title) title.textContent = "Your next best move";
    if (copy) copy.textContent = "Add a session to unlock a personal recommendation.";
    if (chip) chip.textContent = "Learning begins with session one";
  } else if (weakest && weakest.avgConfidence <= 3) {
    insight.classList.add("insight-strip--warning");
    if (title) title.textContent = `Give ${weakest.subject} a little more attention`;
    if (copy) copy.textContent = `A short confidence-rebuilding review will do more for your progress than another comfortable session in ${topSubject?.subject || "a strong subject"}.`;
    if (chip) chip.textContent = `Weakest subject · ${weakest.avgConfidence.toFixed(1)} / 5`;
  } else if (streak >= 3) {
    insight.classList.remove("insight-strip--warning");
    if (title) title.textContent = "Consistency is compounding";
    if (copy) copy.textContent = `You are on a ${streak}-day study streak. Protect it with one intentional session today.`;
    if (chip) chip.textContent = `Streak · ${pluralize(streak, "day")}`;
  } else {
    insight.classList.remove("insight-strip--warning");
    if (title) title.textContent = "Your focus is taking shape";
    if (copy) copy.textContent = `Keep building on ${topSubject?.subject || "your strongest subject"} while giving weaker areas a little deliberate time.`;
    if (chip) chip.textContent = "Balanced workspace";
  }
}

function setChartEmpty(canvasId, emptyId, isEmpty) {
  const canvas = document.getElementById(canvasId);
  const empty = document.getElementById(emptyId);
  const wrap = canvas?.closest(".chart-wrap, .donut-wrap");

  if (empty) empty.hidden = !isEmpty;
  if (wrap) wrap.classList.toggle("is-empty", isEmpty);
}

function createCharts() {
  if (!window.Chart || charts.ready) return Boolean(charts.ready);

  const { Chart } = window;
  Chart.defaults.font.family = "'Manrope', sans-serif";
  Chart.defaults.font.size = 12;
  Chart.defaults.color = "rgba(213, 216, 240, 0.58)";

  const tooltip = {
    backgroundColor: "rgba(12, 14, 28, 0.96)",
    borderColor: "rgba(255, 255, 255, 0.1)",
    borderWidth: 1,
    padding: 12,
    titleColor: "#F4F3FF",
    bodyColor: "#B7BAD2",
    displayColors: false,
    cornerRadius: 10,
    titleFont: { weight: "700" },
  };

  const weeklyCanvas = document.getElementById("weeklyChart");
  const weeklyCtx = weeklyCanvas?.getContext("2d");
  if (weeklyCtx) {
    const weeklyGradient = weeklyCtx.createLinearGradient(0, 0, 0, 280);
    weeklyGradient.addColorStop(0, "rgba(167, 139, 250, 0.95)");
    weeklyGradient.addColorStop(1, "rgba(59, 130, 246, 0.35)");

    charts.weekly = new Chart(weeklyCtx, {
      type: "bar",
      data: {
        labels: [],
        datasets: [
          {
            data: [],
            backgroundColor: weeklyGradient,
            hoverBackgroundColor: "#C4B5FD",
            borderRadius: 8,
            borderSkipped: false,
            barPercentage: 0.58,
            categoryPercentage: 0.72,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: { duration: chartAnimationDuration },
        plugins: {
          legend: { display: false },
          tooltip: {
            ...tooltip,
            callbacks: {
              label: (context) => `${Number(context.raw)} focus minutes`,
            },
          },
        },
        scales: {
          x: {
            grid: { display: false },
            border: { display: false },
            ticks: { color: "rgba(213, 216, 240, 0.52)", padding: 8 },
          },
          y: {
            beginAtZero: true,
            suggestedMax: 60,
            border: { display: false },
            grid: { color: "rgba(255, 255, 255, 0.055)", drawTicks: false },
            ticks: {
              padding: 10,
              maxTicksLimit: 4,
              callback: (value) => `${value}m`,
            },
          },
        },
      },
    });
  }

  const subjectCanvas = document.getElementById("subjectChart");
  const subjectCtx = subjectCanvas?.getContext("2d");
  if (subjectCtx) {
    charts.subject = new Chart(subjectCtx, {
      type: "doughnut",
      data: {
        labels: [],
        datasets: [
          {
            data: [],
            backgroundColor: [],
            borderWidth: 0,
            hoverOffset: 5,
            spacing: 3,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: "73%",
        animation: { duration: chartAnimationDuration },
        plugins: {
          legend: { display: false },
          tooltip: {
            ...tooltip,
            callbacks: {
              label: (context) => `${context.label}: ${formatDuration(context.raw)}`,
            },
          },
        },
      },
    });
  }

  const trendCanvas = document.getElementById("trendChart");
  const trendCtx = trendCanvas?.getContext("2d");
  if (trendCtx) {
    const trendGradient = trendCtx.createLinearGradient(0, 0, 0, 280);
    trendGradient.addColorStop(0, "rgba(139, 92, 246, 0.34)");
    trendGradient.addColorStop(1, "rgba(139, 92, 246, 0)");

    charts.trend = new Chart(trendCtx, {
      type: "line",
      data: {
        labels: [],
        datasets: [
          {
            data: [],
            borderColor: "#A78BFA",
            backgroundColor: trendGradient,
            fill: true,
            tension: 0.42,
            borderWidth: 2.4,
            pointRadius: 0,
            pointHoverRadius: 4,
            pointHoverBackgroundColor: "#C4B5FD",
            pointHoverBorderColor: "#0B0C18",
            pointHoverBorderWidth: 2,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: { duration: chartAnimationDuration },
        interaction: { intersect: false, mode: "index" },
        plugins: {
          legend: { display: false },
          tooltip: {
            ...tooltip,
            callbacks: {
              label: (context) => `${formatDuration(context.raw)} focused`,
            },
          },
        },
        scales: {
          x: {
            grid: { display: false },
            border: { display: false },
            ticks: {
              color: "rgba(213, 216, 240, 0.52)",
              maxTicksLimit: 7,
              maxRotation: 0,
              padding: 8,
            },
          },
          y: {
            beginAtZero: true,
            border: { display: false },
            grid: { color: "rgba(255, 255, 255, 0.055)", drawTicks: false },
            ticks: {
              padding: 10,
              maxTicksLimit: 4,
              callback: (value) => `${value}m`,
            },
          },
        },
      },
    });
  }

  const confidenceCanvas = document.getElementById("confidenceChart");
  const confidenceCtx = confidenceCanvas?.getContext("2d");
  if (confidenceCtx) {
    charts.confidence = new Chart(confidenceCtx, {
      type: "bar",
      data: {
        labels: [],
        datasets: [
          {
            data: [],
            backgroundColor: [],
            borderRadius: 7,
            borderSkipped: false,
            barThickness: 16,
          },
        ],
      },
      options: {
        indexAxis: "y",
        responsive: true,
        maintainAspectRatio: false,
        animation: { duration: chartAnimationDuration },
        plugins: {
          legend: { display: false },
          tooltip: {
            ...tooltip,
            callbacks: {
              label: (context) => `${Number(context.raw).toFixed(1)} / 5 confidence`,
            },
          },
        },
        scales: {
          x: {
            beginAtZero: true,
            max: 5,
            border: { display: false },
            grid: { color: "rgba(255, 255, 255, 0.055)", drawTicks: false },
            ticks: {
              stepSize: 1,
              padding: 8,
              callback: (value) => `${value}`,
            },
          },
          y: {
            grid: { display: false },
            border: { display: false },
            ticks: {
              color: "rgba(213, 216, 240, 0.68)",
              padding: 8,
            },
          },
        },
      },
    });
  }

  charts.ready = true;
  return true;
}

function updateCharts({ sessions, stats, weekRange, weeklyMinutes, colorMap }) {
  const weeklyDays = Array.from({ length: 7 }, (_, index) => addDays(weekRange.start, index));
  const weeklyLabels = weeklyDays.map((date) => weekdayFormatter.format(date));
  const weeklyData = weeklyDays.map((date) => {
    const value = toISODate(date);
    return sumMinutes(sessions.filter((session) => session.date === value));
  });

  setText("weekly-range", formatWeekRange(weekRange.start, weekRange.end));
  setText("weekly-total", `${formatDuration(weeklyMinutes)} this week`);
  setChartEmpty("weeklyChart", "weekly-chart-empty", weeklyMinutes === 0);

  if (charts.weekly) {
    charts.weekly.data.labels = weeklyLabels;
    charts.weekly.data.datasets[0].data = weeklyData;
    charts.weekly.options.scales.y.suggestedMax = Math.max(60, ...weeklyData);
    charts.weekly.update();
  }

  const distribution = getDistribution(stats, colorMap);
  const totalMinutes = sumMinutes(sessions);
  setChartEmpty("subjectChart", "subject-chart-empty", stats.length === 0);
  setText("subject-count", pluralize(stats.length, "subject"));
  setText("subject-donut-total", totalMinutes ? formatDuration(totalMinutes) : "0h");

  if (charts.subject) {
    charts.subject.data.labels = distribution.map((entry) => entry.subject);
    charts.subject.data.datasets[0].data = distribution.map((entry) => entry.minutes);
    charts.subject.data.datasets[0].backgroundColor = distribution.map((entry) => entry.color);
    charts.subject.update();
  }

  const legend = document.getElementById("subject-legend");
  if (legend) {
    legend.innerHTML = distribution
      .map(
        (entry) => `
          <li>
            <span class="subject-legend__dot" style="background: ${entry.color}"></span>
            <span class="subject-legend__name">${escapeHTML(entry.subject)}</span>
            <span class="subject-legend__value">${formatDuration(entry.minutes)}</span>
          </li>
        `,
      )
      .join("");
  }

  const trendEnd = new Date();
  const trendStart = addDays(trendEnd, -13);
  const trendDays = Array.from({ length: 14 }, (_, index) => addDays(trendStart, index));
  const trendData = trendDays.map((date) => {
    const value = toISODate(date);
    return sumMinutes(sessions.filter((session) => session.date === value));
  });
  const trendMinutes = trendData.reduce((total, value) => total + value, 0);

  setChartEmpty("trendChart", "trend-chart-empty", trendMinutes === 0);
  if (charts.trend) {
    charts.trend.data.labels = trendDays.map((date) => monthDayFormatter.format(date));
    charts.trend.data.datasets[0].data = trendData;
    charts.trend.update();
  }

  const confidenceStats = stats.slice(0, 6);
  setChartEmpty("confidenceChart", "confidence-chart-empty", confidenceStats.length === 0);
  if (charts.confidence) {
    charts.confidence.data.labels = confidenceStats.map((subject) => subject.subject);
    charts.confidence.data.datasets[0].data = confidenceStats.map(
      (subject) => subject.avgConfidence,
    );
    charts.confidence.data.datasets[0].backgroundColor = confidenceStats.map(
      (subject, index) =>
        colorMap.get(subject.subject) ||
        SUBJECT_PALETTE[index % SUBJECT_PALETTE.length],
    );
    charts.confidence.update();
  }
}

function updateSettings(sessions) {
  setText("settings-session-count", String(sessions.length));
}

export function refreshDashboard() {
  const state = getState();
  const sessions = state.sessions;
  const totalMinutes = sumMinutes(sessions);
  const weekRange = getWeekRange();
  const weeklySessions = sessions.filter(
    (session) => session.date >= weekRange.startISO && session.date <= weekRange.endISO,
  );
  const weeklyMinutes = sumMinutes(weeklySessions);
  const weeklyGoal = Math.max(1, Number(state.profile.dailyGoalMinutes || 120) * 7);
  const weeklyProgress = Math.min(100, Math.round((weeklyMinutes / weeklyGoal) * 100));
  const stats = getSubjectStats(sessions);
  const weeklyStats = getSubjectStats(weeklySessions);
  const colorMap = getSubjectColorMap(sessions.map((session) => session.subject));
  const weakest = getWeakestSubject(stats);
  const strongest = getStrongestSubject(stats);
  const activeSubjects = getActiveSubjectStats(stats);
  const streak = getCurrentStreak(sessions);
  const longestStreak = getLongestStreak(sessions);
  const averageConfidence = sessions.length
    ? sessions.reduce((total, session) => total + Number(session.confidence || 0), 0) / sessions.length
    : 0;
  const hasSample = sessions.some((session) => session.isSample);
  const topWeekSubject = getTopSubject(weeklyStats)?.subject || "—";

  updateHero({
    weeklyMinutes,
    weeklyGoal,
    weeklyProgress,
    streak,
    topWeekSubject,
    weekSessionCount: weeklySessions.length,
    hasSample,
  });
  updateStats({
    sessions,
    totalMinutes,
    weeklyMinutes,
    weeklyGoal,
    weeklyProgress,
    activeSubjects,
    streak,
    longestStreak,
  });
  renderWeakest(weakest, colorMap);
  renderAlerts(
    buildAlerts({
      sessions,
      weakest,
      streak,
      weeklyMinutes,
      weeklyGoal,
      activeSubjects,
    }),
  );
  renderRecent(sessions, colorMap);
  updateAnalytics({
    sessions,
    stats,
    weakest,
    strongest,
    averageConfidence,
    streak,
  });
  updateCharts({ sessions, stats, weekRange, weeklyMinutes, colorMap });
  updateSettings(sessions);
  refreshIcons();
}

function initClock() {
  updateDate();
  updateTime();
  updateYear();

  const sync = () => {
    if (!document.hidden) updateTime();
  };

  window.setInterval(sync, 30_000);
  document.addEventListener("visibilitychange", sync);
}

export function initDashboard() {
  initClock();

  if (!createCharts()) {
    window.addEventListener(
      "load",
      () => {
        createCharts();
        refreshDashboard();
      },
      { once: true },
    );
  }

  refreshDashboard();

  document.addEventListener("studysprint:sessions-changed", refreshDashboard);
  document.addEventListener("studysprint:sectionchange", (event) => {
    if (event.detail?.section !== "analytics") return;
    requestAnimationFrame(() => {
      Object.values(charts).forEach((chart) => {
        if (chart && typeof chart.resize === "function") chart.resize();
      });
    });
  });

  window.addEventListener("storage", (event) => {
    if (event.key !== "studysprint:state:v1") return;
    syncStorage();
    refreshDashboard();
  });
}
