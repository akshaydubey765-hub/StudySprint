import { initializeStorage } from "./storage.js";
import { initDashboard } from "./dashboard.js";
import { initSessions } from "./sessions.js";
import { initAlerts } from "./alerts.js";
import { initAnimations, observeReveals } from "./animations.js";
import { refreshIcons } from "./utils.js";

const SECTION_TITLES = {
  overview: "StudySprint — Focus, made visible",
  analytics: "Analytics — StudySprint",
  history: "History — StudySprint",
  settings: "Settings — StudySprint",
};

let sections = new Map();
let nav = null;
let navToggle = null;
let currentSectionId = null;

function setMobileNav(open) {
  if (!nav || !navToggle) return;
  nav.classList.toggle("is-open", open);
  document.body.classList.toggle("nav-open", open && window.innerWidth <= 980);
  navToggle.setAttribute("aria-expanded", String(open));
  navToggle.setAttribute("aria-label", open ? "Close navigation" : "Open navigation");
}

function getSectionFromHash() {
  return window.location.hash.replace("#", "") || "overview";
}

function renderSection(id, { focus = false, scroll = false } = {}) {
  const nextSection = sections.get(id);
  if (!nextSection) return;

  if (currentSectionId === id) {
    if (scroll) window.scrollTo({ top: 0, behavior: "smooth" });
    if (focus) nextSection.focus({ preventScroll: true });
    return;
  }

  currentSectionId = id;

  sections.forEach((section, sectionId) => {
    const isActive = sectionId === id;
    section.hidden = !isActive;
    section.classList.toggle("is-active", isActive);
  });

  document.querySelectorAll(".nav__link[data-section-link]").forEach((link) => {
    const isActive = link.dataset.sectionLink === id;
    link.classList.toggle("is-active", isActive);
    if (isActive) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  });

  document.title = SECTION_TITLES[id] ?? "StudySprint";
  observeReveals(nextSection);
  document.dispatchEvent(
    new CustomEvent("studysprint:sectionchange", { detail: { section: id } }),
  );

  if (scroll) {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  if (focus) {
    nextSection.tabIndex = -1;
    nextSection.focus({ preventScroll: true });
  }
}

function initNavigation() {
  sections = new Map(
    [...document.querySelectorAll("[data-section]")].map((section) => [section.dataset.section, section]),
  );
  nav = document.getElementById("primary-nav");
  navToggle = document.querySelector(".nav__toggle");

  document.addEventListener("click", (event) => {
    if (event.target.closest('[data-action="add-session"]')) setMobileNav(false);

    const routeLink = event.target.closest("[data-section-link]");
    if (routeLink) {
      const id = routeLink.dataset.sectionLink;
      if (!sections.has(id)) return;

      event.preventDefault();
      setMobileNav(false);

      if (window.location.hash === `#${id}`) {
        renderSection(id, { focus: true, scroll: true });
      } else {
        window.location.hash = id;
      }
      return;
    }

    if (nav?.classList.contains("is-open") && !nav.contains(event.target)) {
      setMobileNav(false);
    }
  });

  window.addEventListener("hashchange", () => {
    const id = getSectionFromHash();
    if (!sections.has(id)) {
      renderSection("overview", { focus: true, scroll: true });
      return;
    }
    renderSection(id, { focus: true, scroll: true });
  });

  navToggle?.addEventListener("click", () => {
    setMobileNav(!nav.classList.contains("is-open"));
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && nav?.classList.contains("is-open")) {
      setMobileNav(false);
      navToggle?.focus();
    }
  });

  window.addEventListener("resize", () => {
    if (window.innerWidth > 980) setMobileNav(false);
  });

  const initialId = getSectionFromHash();
  const initialSection = sections.has(initialId) ? initialId : "overview";
  renderSection(initialSection, { focus: false, scroll: false });

  if (initialSection !== initialId) {
    window.history.replaceState(null, "", "#overview");
  }
}

function boot() {
  initializeStorage();
  initAlerts();
  initDashboard();
  initSessions();
  initNavigation();
  initAnimations();
  refreshIcons();

  window.addEventListener("load", refreshIcons, { once: true });
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", boot, { once: true });
} else {
  boot();
}
