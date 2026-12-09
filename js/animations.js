const reduceMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
export const prefersReducedMotion = reduceMotionQuery.matches;

const revealObserver = new IntersectionObserver(
  (entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add("is-visible");
      revealObserver.unobserve(entry.target);
    });
  },
  { threshold: 0.1, rootMargin: "0px 0px -7% 0px" },
);

function setHeaderState() {
  const header = document.getElementById("site-header");
  if (header) header.classList.toggle("is-scrolled", window.scrollY > 14);
}

export function observeReveals(root = document) {
  if (prefersReducedMotion) {
    root.querySelectorAll(".reveal").forEach((node) => node.classList.add("is-visible"));
    return;
  }

  root.querySelectorAll(".reveal:not(.is-visible)").forEach((node, index) => {
    if (!node.offsetParent) return;

    node.style.setProperty("--reveal-delay", `${Math.min(index * 55, 360)}ms`);
    revealObserver.observe(node);
  });
}

export function animateNumber(
  node,
  target,
  { duration = 900, decimals = 0, format } = {},
) {
  if (!node) return;

  const next = Number(target) || 0;
  const previous = Number(node.dataset.value ?? 0);
  const formatter =
    format ?? ((value) => value.toFixed(decimals));

  node.dataset.value = String(next);
  cancelAnimationFrame(Number(node.dataset.raf) || 0);

  if (prefersReducedMotion || document.hidden) {
    node.textContent = formatter(next);
    return;
  }

  const start = performance.now();
  const from = Number.isFinite(previous) ? previous : 0;

  const tick = (now) => {
    const progress = Math.min((now - start) / duration, 1);
    const eased = 1 - Math.pow(1 - progress, 3);
    node.textContent = formatter(from + (next - from) * eased);

    if (progress < 1) {
      node.dataset.raf = String(requestAnimationFrame(tick));
    }
  };

  node.dataset.raf = String(requestAnimationFrame(tick));
}

function initAmbientPointer() {
  const pointer = document.getElementById("ambient-pointer");
  if (!pointer || prefersReducedMotion || !window.matchMedia("(pointer: fine)").matches) return;

  const size = 760;
  let targetX = window.innerWidth / 2;
  let targetY = window.innerHeight * 0.34;
  let currentX = targetX;
  let currentY = targetY;
  let frame = 0;

  pointer.style.transform = `translate3d(${currentX - size / 2}px, ${currentY - size / 2}px, 0)`;

  const paint = () => {
    currentX += (targetX - currentX) * 0.12;
    currentY += (targetY - currentY) * 0.12;
    pointer.style.transform = `translate3d(${currentX - size / 2}px, ${currentY - size / 2}px, 0)`;

    if (Math.abs(targetX - currentX) > 0.4 || Math.abs(targetY - currentY) > 0.4) {
      frame = requestAnimationFrame(paint);
    } else {
      frame = 0;
    }
  };

  window.addEventListener(
    "pointermove",
    (event) => {
      targetX = event.clientX;
      targetY = event.clientY;
      if (!frame) frame = requestAnimationFrame(paint);
    },
    { passive: true },
  );
}

export function initAnimations() {
  setHeaderState();
  window.addEventListener("scroll", setHeaderState, { passive: true });
  initAmbientPointer();
  observeReveals();
}
