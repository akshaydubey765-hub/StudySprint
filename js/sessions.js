import { getState, saveState, syncStorage } from "./storage.js";
import { showToast } from "./alerts.js";
import {
  confidencePips,
  createId,
  escapeHTML,
  formatDuration,
  formatLongDate,
  formatRelativeDate,
  getSubjectColor,
  getSubjectColorMap,
  getSubjectInitial,
  isValidISODate,
  pluralize,
  refreshIcons,
  toISODate,
} from "./utils.js";

const FILTER_DEFAULTS = {
  query: "",
  subject: "all",
  from: "",
  to: "",
};

const FILTER_FIELDS = ["date", "subject", "minutes", "confidence"];

const filters = { ...FILTER_DEFAULTS };
const refs = {};
let pendingDeleteId = null;

function getRefs() {
  refs.search = document.getElementById("history-search");
  refs.subjectFilter = document.getElementById("history-subject");
  refs.fromFilter = document.getElementById("history-from");
  refs.toFilter = document.getElementById("history-to");
  refs.clearFilters = document.getElementById("clear-filters");
  refs.count = document.getElementById("history-count");
  refs.list = document.getElementById("history-list");
  refs.empty = document.getElementById("history-empty");
  refs.emptyTitle = document.getElementById("history-empty-title");
  refs.emptyText = document.getElementById("history-empty-text");
  refs.emptyAdd = document.getElementById("history-empty-add");
  refs.emptyClear = document.getElementById("history-empty-clear");
  refs.subjectSuggestions = document.getElementById("subject-suggestions");

  refs.sessionModal = document.getElementById("session-modal");
  refs.sessionForm = document.getElementById("session-form");
  refs.sessionId = document.getElementById("session-id");
  refs.sessionDate = document.getElementById("session-date");
  refs.sessionSubject = document.getElementById("session-subject");
  refs.sessionMinutes = document.getElementById("session-minutes");
  refs.sessionFormError = document.getElementById("session-form-error");
  refs.modalTitle = document.getElementById("session-modal-title");
  refs.modalSubtitle = document.getElementById("session-modal-subtitle");
  refs.saveLabel = document.getElementById("session-save-label");

  refs.confirmModal = document.getElementById("confirm-modal");
  refs.confirmMessage = document.getElementById("confirm-message");
  refs.confirmDelete = document.getElementById("confirm-delete");
}

function setMaxDates() {
  const today = toISODate(new Date());
  [refs.sessionDate, refs.fromFilter, refs.toFilter].forEach((input) => {
    if (input) input.max = today;
  });
}

function isFilterActive() {
  return Boolean(
    filters.query.trim() ||
      filters.subject !== "all" ||
      filters.from ||
      filters.to,
  );
}

function getSubjects(sessions) {
  return [...new Set(sessions.map((session) => session.subject))].sort((a, b) =>
    a.localeCompare(b),
  );
}

function populateSubjectControls(sessions) {
  const subjects = getSubjects(sessions);

  if (filters.subject !== "all" && !subjects.includes(filters.subject)) {
    filters.subject = "all";
  }

  if (refs.subjectFilter) {
    refs.subjectFilter.innerHTML = [
      '<option value="all">All subjects</option>',
      ...subjects.map(
        (subject) => `<option value="${escapeHTML(subject)}">${escapeHTML(subject)}</option>`,
      ),
    ].join("");
    refs.subjectFilter.value = filters.subject;
  }

  if (refs.subjectSuggestions) {
    refs.subjectSuggestions.innerHTML = subjects
      .map((subject) => `<option value="${escapeHTML(subject)}"></option>`)
      .join("");
  }
}

function getFilteredSessions(sessions) {
  const query = filters.query.trim().toLowerCase();

  return sessions
    .filter((session) => {
      if (query && !session.subject.toLowerCase().includes(query)) return false;
      if (filters.subject !== "all" && session.subject !== filters.subject) return false;
      if (filters.from && session.date < filters.from) return false;
      if (filters.to && session.date > filters.to) return false;
      return true;
    })
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
}

function sessionMarkup(session, colorMap) {
  return `
    <li class="session-item">
      <span class="subject-mark" style="--mark: ${colorMap.get(session.subject) || getSubjectColor(session.subject)}" aria-hidden="true">${getSubjectInitial(session.subject)}</span>
      <div class="session-item__copy">
        <strong>${escapeHTML(session.subject)}</strong>
        <span>${formatRelativeDate(session.date)} · ${formatDuration(session.minutes)}</span>
      </div>
      <span class="confidence-pips" role="img" aria-label="Confidence ${session.confidence} out of 5">${confidencePips(session.confidence)}</span>
      <div class="session-item__actions">
        <button class="icon-button icon-button--sm" type="button" data-action="edit-session" data-id="${escapeHTML(session.id)}" aria-label="Edit ${escapeHTML(session.subject)} session">
          <i data-lucide="pencil" aria-hidden="true"></i>
        </button>
        <button class="icon-button icon-button--sm icon-button--danger" type="button" data-action="delete-session" data-id="${escapeHTML(session.id)}" aria-label="Delete ${escapeHTML(session.subject)} session">
          <i data-lucide="trash-2" aria-hidden="true"></i>
        </button>
      </div>
    </li>
  `;
}

function renderHistory({ refreshSubjectOptions = false } = {}) {
  const state = getState();
  const sessions = state.sessions;

  if (refreshSubjectOptions) populateSubjectControls(sessions);

  if (refs.subjectFilter) refs.subjectFilter.value = filters.subject;
  const hasFilters = isFilterActive();
  const filtered = getFilteredSessions(sessions);
  const colorMap = getSubjectColorMap(sessions.map((session) => session.subject));

  if (refs.clearFilters) refs.clearFilters.disabled = !hasFilters;

  if (refs.count) {
    refs.count.textContent = hasFilters
      ? `${filtered.length} of ${pluralize(sessions.length, "session")}`
      : pluralize(sessions.length, "session");
  }

  if (refs.list) {
    refs.list.innerHTML = filtered
      .map((session) => sessionMarkup(session, colorMap))
      .join("");
  }

  const isEmpty = filtered.length === 0;
  if (refs.empty) refs.empty.hidden = !isEmpty;

  if (isEmpty) {
    const hasAnySessions = sessions.length > 0;
    if (refs.emptyTitle) {
      refs.emptyTitle.textContent = hasAnySessions
        ? "No sessions match those filters."
        : "Your study story starts with one session.";
    }
    if (refs.emptyText) {
      refs.emptyText.textContent = hasAnySessions
        ? "Try a different subject, search term or date range."
        : "Complete a focused sprint and it will appear here with its date, duration and confidence rating.";
    }
    if (refs.emptyAdd) {
      refs.emptyAdd.innerHTML = hasAnySessions
        ? '<i data-lucide="plus" aria-hidden="true"></i>Add a session'
        : '<i data-lucide="plus" aria-hidden="true"></i>Add your first session <i data-lucide="arrow-right" aria-hidden="true"></i>';
    }
    if (refs.emptyClear) refs.emptyClear.hidden = !hasFilters;
  }

  refreshIcons();
}

function resetFilters({ render = true } = {}) {
  Object.assign(filters, FILTER_DEFAULTS);

  if (refs.search) refs.search.value = "";
  if (refs.subjectFilter) refs.subjectFilter.value = "all";
  if (refs.fromFilter) refs.fromFilter.value = "";
  if (refs.toFilter) refs.toFilter.value = "";

  if (render) renderHistory();
}

function setFieldError(name, message) {
  const field = document.getElementById(`field-${name}`);
  const error = document.getElementById(`${name}-error`);
  if (!field || !error) return;

  field.classList.toggle("is-invalid", Boolean(message));
  error.textContent = message || "";
  error.hidden = !message;

  field.querySelectorAll("input").forEach((input) => {
    if (message) input.setAttribute("aria-invalid", "true");
    else input.removeAttribute("aria-invalid");
  });
}

function clearFieldError(name) {
  setFieldError(name, "");

  if (refs.sessionFormError) {
    refs.sessionFormError.hidden = true;
    refs.sessionFormError.textContent = "";
  }
}

function clearAllErrors() {
  FILTER_FIELDS.forEach((field) => setFieldError(field, ""));
  if (refs.sessionFormError) {
    refs.sessionFormError.hidden = true;
    refs.sessionFormError.textContent = "";
  }
}

function validateForm() {
  const errors = {};
  const date = refs.sessionDate.value.trim();
  const subject = refs.sessionSubject.value.trim();
  const minutesValue = refs.sessionMinutes.value.trim();
  const minutes = Number(minutesValue);
  const confidenceInput = refs.sessionForm.querySelector('input[name="confidence"]:checked');
  const confidence = Number(confidenceInput?.value);
  const today = toISODate(new Date());

  if (!date) {
    errors.date = "Choose a date.";
  } else if (!isValidISODate(date)) {
    errors.date = "Enter a valid calendar date.";
  } else if (date > today) {
    errors.date = "Future dates are not allowed.";
  }

  if (!subject) {
    errors.subject = "Enter the subject you studied.";
  }

  if (!minutesValue) {
    errors.minutes = "Enter how many minutes you studied.";
  } else if (!Number.isFinite(minutes) || minutes <= 0) {
    errors.minutes = "Minutes must be a positive number.";
  } else if (minutes > 1440) {
    errors.minutes = "Keep a single session at 24 hours or less.";
  }

  if (!confidenceInput) {
    errors.confidence = "Choose a confidence rating from 1 to 5.";
  } else if (!Number.isInteger(confidence) || confidence < 1 || confidence > 5) {
    errors.confidence = "Confidence must be between 1 and 5.";
  }

  FILTER_FIELDS.forEach((field) => setFieldError(field, errors[field] || ""));

  if (Object.keys(errors).length) {
    if (refs.sessionFormError) {
      refs.sessionFormError.textContent = "Check the highlighted fields and try again.";
      refs.sessionFormError.hidden = false;
    }

    const firstInvalid = refs.sessionForm.querySelector(
      ".field.is-invalid input:not([type='hidden']), .field.is-invalid select",
    );
    firstInvalid?.focus();
    return null;
  }

  if (refs.sessionFormError) {
    refs.sessionFormError.hidden = true;
    refs.sessionFormError.textContent = "";
  }

  return {
    date,
    subject,
    minutes: Math.round(minutes * 10) / 10,
    confidence,
  };
}

function syncBodyLock() {
  document.body.classList.toggle(
    "modal-open",
    Boolean(document.querySelector("dialog[open]")),
  );
}

function openDialog(dialog) {
  if (!dialog || dialog.open) return;

  dialog.classList.remove("is-open", "is-closing");
  dialog.showModal();
  document.body.classList.add("modal-open");

  requestAnimationFrame(() => dialog.classList.add("is-open"));
}

function closeDialog(dialog) {
  if (!dialog?.open || dialog.classList.contains("is-closing")) return;

  dialog.classList.remove("is-open");
  dialog.classList.add("is-closing");

  window.setTimeout(() => {
    if (dialog.open) dialog.close();
    dialog.classList.remove("is-closing");
    syncBodyLock();
  }, 220);
}

function openSessionModal({ session = null, subject = "" } = {}) {
  if (!refs.sessionModal) return;

  clearAllErrors();
  refs.sessionForm.reset();
  setMaxDates();

  refs.sessionId.value = session?.id || "";
  refs.sessionDate.value = session?.date || toISODate(new Date());
  refs.sessionSubject.value = session?.subject || subject;
  refs.sessionMinutes.value = session ? String(session.minutes) : "";

  const confidence = session ? String(session.confidence) : "";
  refs.sessionForm.querySelectorAll('input[name="confidence"]').forEach((input) => {
    input.checked = input.value === confidence;
  });

  if (refs.modalTitle) {
    refs.modalTitle.textContent = session ? "Edit session" : "Add a session";
  }
  if (refs.modalSubtitle) {
    refs.modalSubtitle.textContent = session
      ? "Update the details and keep your study record accurate. All fields are required."
      : "Log the time you invested and how confident you felt. All fields are required.";
  }
  if (refs.saveLabel) {
    refs.saveLabel.textContent = session ? "Save changes" : "Save session";
  }

  openDialog(refs.sessionModal);

  window.setTimeout(() => {
    if (session) refs.sessionDate.focus();
    else refs.sessionSubject.focus();
  }, 160);
}

function openDeleteConfirm(session) {
  if (!session) return;

  pendingDeleteId = session.id;
  if (refs.confirmMessage) {
    refs.confirmMessage.textContent = `“${session.subject}” on ${formatLongDate(session.date)} (${formatDuration(session.minutes)}) will be permanently removed from this device.`;
  }
  openDialog(refs.confirmModal);
}

function dispatchSessionsChanged() {
  document.dispatchEvent(new CustomEvent("studysprint:sessions-changed"));
}

function handleSessionSubmit(event) {
  event.preventDefault();

  const data = validateForm();
  if (!data) return;

  const state = getState();
  const editingId = refs.sessionId.value;
  const now = new Date().toISOString();
  let clearedSamples = false;
  let message = "";

  if (editingId) {
    const index = state.sessions.findIndex((session) => session.id === editingId);
    if (index === -1) {
      showToast({
        title: "Session not found",
        message: "It may have been removed in another tab. Refresh and try again.",
        icon: "triangle-alert",
      });
      closeDialog(refs.sessionModal);
      return;
    }

    state.sessions[index] = {
      ...state.sessions[index],
      ...data,
      updatedAt: now,
      isSample: false,
    };
    message = `${data.subject} · ${formatDuration(data.minutes)} on ${formatRelativeDate(data.date)}.`;
  } else {
    clearedSamples = state.sessions.some((session) => session.isSample);
    if (clearedSamples) {
      state.sessions = state.sessions.filter((session) => !session.isSample);
    }

    state.sessions.push({
      id: createId("session"),
      ...data,
      createdAt: now,
      updatedAt: now,
      isSample: false,
    });
    resetFilters({ render: false });
    message = clearedSamples
      ? "Sample preview cleared. Your first real session is now in the dashboard."
      : `${data.subject} · ${formatDuration(data.minutes)} on ${formatRelativeDate(data.date)}.`;
  }

  state.meta.demoSeeded = true;
  saveState(state);

  closeDialog(refs.sessionModal);
  renderHistory({ refreshSubjectOptions: true });
  dispatchSessionsChanged();

  showToast({
    title: editingId ? "Session updated" : "Session saved",
    message,
    icon: editingId ? "pencil" : "check",
  });
}

function handleDeleteConfirm() {
  if (!pendingDeleteId) return;

  const state = getState();
  const session = state.sessions.find((item) => item.id === pendingDeleteId);
  if (!session) {
    closeDialog(refs.confirmModal);
    return;
  }

  state.sessions = state.sessions.filter((item) => item.id !== pendingDeleteId);
  saveState(state);
  pendingDeleteId = null;

  closeDialog(refs.confirmModal);
  renderHistory({ refreshSubjectOptions: true });
  dispatchSessionsChanged();

  showToast({
    title: "Session deleted",
    message: `${session.subject} · ${formatDuration(session.minutes)} was removed from your history.`,
    icon: "trash-2",
  });
}

function initModalInteractions() {
  [refs.sessionModal, refs.confirmModal].forEach((dialog) => {
    if (!dialog) return;

    dialog.addEventListener("cancel", (event) => {
      event.preventDefault();
      closeDialog(dialog);
    });

    dialog.addEventListener("click", (event) => {
      if (event.target === dialog) closeDialog(dialog);
    });

    dialog.addEventListener("close", () => {
      syncBodyLock();
      if (dialog === refs.confirmModal) pendingDeleteId = null;
    });
  });

  refs.sessionForm?.addEventListener("submit", handleSessionSubmit);

  refs.sessionForm?.addEventListener("input", (event) => {
    const name = event.target.name;
    if (name && FILTER_FIELDS.includes(name)) clearFieldError(name);
  });

  refs.sessionForm?.addEventListener("change", (event) => {
    if (event.target.name === "confidence") clearFieldError("confidence");
  });

  refs.confirmDelete?.addEventListener("click", handleDeleteConfirm);
}

function initHistoryFilters() {
  refs.search?.addEventListener("input", () => {
    filters.query = refs.search.value;
    renderHistory();
  });

  refs.subjectFilter?.addEventListener("change", () => {
    filters.subject = refs.subjectFilter.value;
    renderHistory();
  });

  refs.fromFilter?.addEventListener("change", () => {
    filters.from = refs.fromFilter.value;
    renderHistory();
  });

  refs.toFilter?.addEventListener("change", () => {
    filters.to = refs.toFilter.value;
    renderHistory();
  });

  refs.clearFilters?.addEventListener("click", () => {
    resetFilters();
    refs.search?.focus();
  });

  refs.emptyClear?.addEventListener("click", () => {
    resetFilters();
    refs.search?.focus();
  });
}

function initGlobalActions() {
  document.addEventListener("click", (event) => {
    const closeTrigger = event.target.closest("[data-close-dialog]");
    if (closeTrigger) {
      const dialog = closeTrigger.closest("dialog");
      if (dialog) closeDialog(dialog);
      return;
    }

    const trigger = event.target.closest("[data-action]");
    if (!trigger) return;

    const action = trigger.dataset.action;
    if (action === "add-session") {
      event.preventDefault();
      openSessionModal({ subject: trigger.dataset.subject || "" });
      return;
    }

    if (action === "edit-session") {
      event.preventDefault();
      const session = getState().sessions.find((item) => item.id === trigger.dataset.id);
      if (session) openSessionModal({ session });
      return;
    }

    if (action === "delete-session") {
      event.preventDefault();
      const session = getState().sessions.find((item) => item.id === trigger.dataset.id);
      if (session) openDeleteConfirm(session);
    }
  });
}

export function initSessions() {
  getRefs();
  setMaxDates();
  initModalInteractions();
  initHistoryFilters();
  initGlobalActions();
  renderHistory({ refreshSubjectOptions: true });

  window.addEventListener("storage", (event) => {
    if (event.key !== "studysprint:state:v1") return;
    syncStorage();
    renderHistory({ refreshSubjectOptions: true });
  });
}
