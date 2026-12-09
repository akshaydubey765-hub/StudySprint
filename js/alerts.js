import { refreshIcons } from "./utils.js";

const MAX_TOASTS = 3;
const AUTO_DISMISS_MS = 4200;

function dismissToast(toast) {
  if (!toast.isConnected || toast.classList.contains("is-leaving")) return;
  toast.classList.add("is-leaving");
  window.setTimeout(() => toast.remove(), 260);
}

export function showToast({ title, message, icon = "sparkles" }) {
  const stack = document.getElementById("toast-stack");
  if (!stack) return;

  while (stack.children.length >= MAX_TOASTS) {
    stack.firstElementChild?.remove();
  }

  const toast = document.createElement("div");
  toast.className = "toast";
  toast.innerHTML = `
    <span class="toast__icon"><i data-lucide="${icon}" aria-hidden="true"></i></span>
    <div class="toast__copy">
      <strong></strong>
      <p></p>
    </div>
    <button class="toast__close" type="button" aria-label="Dismiss notification">
      <i data-lucide="x" aria-hidden="true"></i>
    </button>
  `;

  toast.querySelector("strong").textContent = title;
  toast.querySelector("p").textContent = message;
  stack.append(toast);
  refreshIcons();

  toast.querySelector(".toast__close").addEventListener("click", () => dismissToast(toast));
  window.setTimeout(() => dismissToast(toast), AUTO_DISMISS_MS);
}

export function initAlerts() {
  const stack = document.getElementById("toast-stack");
  if (stack) stack.setAttribute("role", "status");
}
