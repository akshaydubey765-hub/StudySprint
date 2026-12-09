import { createId, isValidISODate, toISODate } from "./utils.js";

const STORAGE_KEY = "studysprint:state:v1";
const CURRENT_VERSION = 2;
const DEFAULT_DAILY_GOAL = 120;

const SAMPLE_SESSIONS = [
  { offset: 0, subject: "Mathematics", minutes: 55, confidence: 4 },
  { offset: 0, subject: "Design", minutes: 30, confidence: 5 },
  { offset: 1, subject: "Physics", minutes: 45, confidence: 2 },
  { offset: 1, subject: "Programming", minutes: 35, confidence: 4 },
  { offset: 2, subject: "Mathematics", minutes: 60, confidence: 3 },
  { offset: 3, subject: "Literature", minutes: 25, confidence: 4 },
  { offset: 3, subject: "Programming", minutes: 70, confidence: 5 },
  { offset: 4, subject: "Physics", minutes: 50, confidence: 2 },
  { offset: 5, subject: "Mathematics", minutes: 40, confidence: 3 },
  { offset: 6, subject: "Design", minutes: 30, confidence: 4 },
  { offset: 8, subject: "Physics", minutes: 35, confidence: 2 },
  { offset: 8, subject: "Literature", minutes: 40, confidence: 4 },
];

let memoryState = null;

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function createSampleSessions() {
  const now = new Date();

  return SAMPLE_SESSIONS.map((sample, index) => {
    const date = new Date(now);
    date.setDate(date.getDate() - sample.offset);

    const createdAt = new Date(
      now.getTime() - sample.offset * 86_400_000 - index * 3_600_000,
    );

    return {
      id: createId("demo"),
      date: toISODate(date),
      subject: sample.subject,
      minutes: sample.minutes,
      confidence: sample.confidence,
      createdAt: createdAt.toISOString(),
      updatedAt: createdAt.toISOString(),
      isSample: true,
    };
  });
}

function createDefaultState({ withSamples = true } = {}) {
  const now = new Date().toISOString();
  return {
    version: CURRENT_VERSION,
    sessions: withSamples ? createSampleSessions() : [],
    profile: {
      displayName: "Learner",
      dailyGoalMinutes: DEFAULT_DAILY_GOAL,
    },
    settings: {
      theme: "midnight",
      ambientMotion: true,
      soundAlerts: true,
    },
    meta: {
      createdAt: now,
      updatedAt: now,
      demoSeeded: withSamples,
    },
  };
}

function normalizeSession(value) {
  if (!value || typeof value !== "object") return null;

  const date = typeof value.date === "string" ? value.date.trim() : "";
  const subject = typeof value.subject === "string" ? value.subject.trim().slice(0, 60) : "";
  const minutes = Number(value.minutes);
  const confidence = Number(value.confidence);
  const today = toISODate(new Date());

  if (!isValidISODate(date) || date > today) return null;
  if (!subject) return null;
  if (!Number.isFinite(minutes) || minutes <= 0) return null;
  if (!Number.isInteger(confidence) || confidence < 1 || confidence > 5) return null;

  const createdAt =
    typeof value.createdAt === "string" && !Number.isNaN(Date.parse(value.createdAt))
      ? new Date(value.createdAt).toISOString()
      : new Date(`${date}T12:00:00`).toISOString();

  return {
    id: typeof value.id === "string" && value.id ? value.id : createId(),
    date,
    subject,
    minutes: Math.round(minutes * 10) / 10,
    confidence,
    createdAt,
    updatedAt:
      typeof value.updatedAt === "string" && !Number.isNaN(Date.parse(value.updatedAt))
        ? new Date(value.updatedAt).toISOString()
        : createdAt,
    isSample: Boolean(value.isSample),
  };
}

function normalizeState(raw) {
  const source = raw && typeof raw === "object" ? raw : {};
  const seenIds = new Set();

  const sessions = (Array.isArray(source.sessions) ? source.sessions : [])
    .map(normalizeSession)
    .filter((session) => {
      if (!session || seenIds.has(session.id)) return false;
      seenIds.add(session.id);
      return true;
    })
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));

  const dailyGoal = Number(source.profile?.dailyGoalMinutes);

  return {
    version: CURRENT_VERSION,
    sessions,
    profile: {
      displayName:
        typeof source.profile?.displayName === "string" && source.profile.displayName.trim()
          ? source.profile.displayName.trim().slice(0, 40)
          : "Learner",
      dailyGoalMinutes:
        Number.isFinite(dailyGoal) && dailyGoal > 0 ? dailyGoal : DEFAULT_DAILY_GOAL,
    },
    settings: {
      theme: "midnight",
      ambientMotion: source.settings?.ambientMotion !== false,
      soundAlerts: source.settings?.soundAlerts !== false,
    },
    meta: {
      createdAt:
        typeof source.meta?.createdAt === "string"
          ? source.meta.createdAt
          : new Date().toISOString(),
      updatedAt:
        typeof source.meta?.updatedAt === "string"
          ? source.meta.updatedAt
          : new Date().toISOString(),
      demoSeeded: Boolean(source.meta?.demoSeeded),
    },
  };
}

function readRawState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (error) {
    console.warn("StudySprint could not read local data.", error);
    return null;
  }
}

function persist(state) {
  const next = normalizeState(state);
  next.meta.updatedAt = new Date().toISOString();

  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    memoryState = next;
  } catch (error) {
    console.warn("StudySprint could not save local data.", error);
    memoryState = next;
  }

  return next;
}

export function initializeStorage() {
  const raw = readRawState();

  if (!raw) {
    const initial = createDefaultState({ withSamples: true });
    return persist(initial);
  }

  const state = normalizeState(raw);
  const needsPreview =
    state.sessions.length === 0 &&
    !state.meta.demoSeeded;

  if (needsPreview) {
    state.sessions = createSampleSessions();
    state.meta.demoSeeded = true;
  }

  if (state.sessions.length > 0) {
    state.meta.demoSeeded = true;
  }

  return persist(state);
}

export function getState() {
  if (memoryState) return clone(memoryState);

  const raw = readRawState();
  if (!raw) return clone(createDefaultState({ withSamples: false }));

  return clone(normalizeState(raw));
}

export function saveState(nextState) {
  return persist(nextState);
}

export function syncStorage() {
  const raw = readRawState();
  memoryState = raw ? normalizeState(raw) : normalizeState({});
  return clone(memoryState);
}
