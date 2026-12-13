(() => {
  let active;
  const edge = 8;
  const gap = 6;

  function position(bubble) {
    const trigger = bubble.firstElementChild;
    const panel = bubble.lastElementChild;
    const anchor = trigger.getBoundingClientRect();
    const below = anchor.bottom + gap;
    const above = anchor.top - panel.offsetHeight - gap;
    const panelWidth = panel.offsetWidth;
    const panelHeight = panel.offsetHeight;
    const left = Math.min(anchor.left, innerWidth - panelWidth - edge);
    const top = below + panelHeight <= innerHeight - edge || above < edge ? below : above;
    panel.style.left = Math.max(edge, left) + "px";
    panel.style.top = Math.max(edge, Math.min(top, innerHeight - panelHeight - edge)) + "px";
  }

  document.addEventListener("toggle", ({ target }) => {
    if (!target.matches?.("details.info-bubble")) return;
    if (target.open) {
      if (active && active !== target) active.open = false;
      active = target;
      position(active);
    } else if (active === target) {
      active = null;
    }
  }, true);

  document.addEventListener("pointerdown", event => {
    if (active && !active.contains(event.target)) active.open = false;
  });
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && active?.open) {
      active.open = false;
      active.firstElementChild.focus();
    }
  });

  function reposition() {
    if (active?.open && active.isConnected) position(active);
  }
  window.addEventListener("resize", reposition);
  window.addEventListener("scroll", reposition, true);

  window.setInfoBubble = (host, text, label, icon = false) => {
    const existing = host.querySelector(":scope > details.info-bubble");
    if (existing) {
      existing.lastElementChild.textContent = text;
      existing.hidden = !text;
      if (!text) existing.open = false;
      else if (existing.open) position(existing);
      return;
    }
    if (!text) return;
    const bubble = document.createElement("details");
    const trigger = document.createElement("summary");
    const panel = document.createElement("div");
    bubble.className = "info-bubble";
    trigger.className = icon ? "info-icon" : "info-value";
    panel.className = "info-panel";
    panel.textContent = text;
    if (icon) {
      trigger.textContent = "i";
      trigger.setAttribute("aria-label", label);
    } else {
      trigger.setAttribute("aria-label", host.textContent.trim() + " · " + label);
      trigger.append(...host.childNodes);
    }
    bubble.append(trigger, panel);
    host.append(bubble);
  };
})();
