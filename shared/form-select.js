(() => {
  "use strict";
  function bindSelect({ select, root, trigger, label, menu }) {
    root.classList.add("pw-select-root");
    trigger.classList.add("pw-select-trigger");
    menu.classList.add("pw-select-popup");
    menu.setAttribute("role", "listbox");

    function choices() {
      return Array.from(menu.querySelectorAll("[role=\"option\"]"));
    }

    let openEvents;

    function close(focus = false) {
      openEvents?.abort();
      if (menu.matches(":popover-open")) menu.hidePopover();
      menu.hidden = true;
      root.classList.remove("is-open");
      trigger.setAttribute("aria-expanded", "false");
      if (focus)
        trigger.focus({
          preventScroll: true
        });
    }

    function sync() {
      label.textContent = select.selectedOptions[0]?.textContent.trim() || "Select";
      menu.replaceChildren();
      for (const option of Array.from(select.options)) {
        if (option.disabled || option.hidden || !option.value)
          continue;
        const item = document.createElement("li");
        item.setAttribute("role", "option");
        item.tabIndex = -1;
        item.dataset.value = option.value;
        item.textContent = option.textContent.trim();
        item.setAttribute("aria-selected", String(select.value === option.value));
        item.classList.toggle("is-selected", select.value === option.value);
        menu.appendChild(item);
      }
    }

    function position() {
      const rect = trigger.getBoundingClientRect();
      menu.style.width = "max-content";
      menu.style.minWidth = rect.width + "px";
      menu.style.maxWidth = Math.min(320, window.innerWidth - 24) + "px";
      const width = Math.min(Math.max(rect.width, menu.getBoundingClientRect().width), window.innerWidth - 24);
      const below = window.innerHeight - rect.bottom - 12,
        above = rect.top - 12;
      const opensBelow = below >= Math.min(220, menu.scrollHeight) || below >= above;
      menu.style.width = width + "px";
      menu.style.maxHeight = Math.max(1, Math.min(280, opensBelow ? below : above)) + "px";
      menu.style.left = Math.max(12, Math.min(rect.left, window.innerWidth - width - 12)) + "px";
      menu.style.right = "auto";
      menu.style.top = opensBelow ? rect.bottom + 6 + "px" : "auto";
      menu.style.bottom = opensBelow ? "auto" : window.innerHeight - rect.top + 6 + "px";
    }

    function open(focus = false, last = false) {
      if (trigger.disabled || select.disabled)
        return;
      document.dispatchEvent(new CustomEvent("pw:picker-open", {
        detail: menu
      }));
      sync();
      menu.hidden = false;
      menu.showPopover();
      root.classList.add("is-open");
      trigger.setAttribute("aria-expanded", "true");
      position();
      openEvents?.abort();
      openEvents = new AbortController();
      const options = { signal: openEvents.signal };
      document.addEventListener("pointerdown", event => {
        if (!root.contains(event.target)) close();
      }, options);
      document.addEventListener("pw:picker-open", event => {
        if (event.detail !== menu) close();
      }, options);
      document.addEventListener("scroll", event => {
        if (!menu.contains(event.target)) position();
      }, { ...options, capture: true });
      window.addEventListener("resize", position, options);
      menu.addEventListener("toggle", () => {
        if (!menu.matches(":popover-open")) close();
      }, options);
      if (focus) {
        const items = choices();
        (last ? items.at(-1) : items.find(item => item.dataset.value === select.value) || items[0])?.focus();
      }
    }

    function choose(item) {
      if (!item || trigger.disabled || select.disabled)
        return;
      close(true);
      select.value = item.dataset.value;
      select.dispatchEvent(new Event("change", {
        bubbles: true
      }));
    }
    trigger.addEventListener("click", () => menu.hidden ? open() : close());
    trigger.addEventListener("keydown", event => {
      if (["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) {
        event.preventDefault();
        open(true, event.key === "ArrowUp" || event.key === "End");
        if (event.key === "Home")
          choices()[0]?.focus();
      } else if (event.key === "Escape" && !menu.hidden) {
        event.preventDefault();
        event.stopPropagation();
        close(true);
      }
    });
    menu.addEventListener("click", event => choose(event.target.closest("[role=\"option\"]")));
    menu.addEventListener("keydown", event => {
      const items = choices(),
        index = items.indexOf(document.activeElement);
      if (!items.length)
        return;
      if (["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) {
        event.preventDefault();
        const next = event.key === "Home" ? 0 : event.key === "End" ? items.length - 1 : (index + (event.key === "ArrowDown" ? 1 : -1) + items.length) % items.length;
        items[next]?.focus();
      } else if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        choose(document.activeElement.closest("[role=\"option\"]"));
      } else if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        close(true);
      } else if (event.key === "Tab")
        close();
    });
    root.addEventListener("focusout", event => {
      if (!menu.hidden && event.relatedTarget && !root.contains(event.relatedTarget)) {
        close();
      }
    });
    select.addEventListener("change", sync);
    // Only an open menu needs document-level events. Release them on close.
    sync();
    close();
    return {
      sync,
      open,
      close
    };
  }

  window.PW_formSelect = function(select) {
    if (!select || select._pwPicker || !HTMLElement.prototype.showPopover) return;
    const id = select.id;
    const root = select.closest(".control") || document.createElement("div");
    if (!root.contains(select)) {
      select.before(root);
      root.append(select);
    }
    root.classList.add("pw-form-select");
    const caption = select.labels[0];
    const trigger = document.createElement("button");
    const label = document.createElement("span");
    const caret = document.createElement("span");
    const menu = document.createElement("ul");

    trigger.id = id + "Trigger";
    trigger.type = "button";
    trigger.className = "select-btn";
    label.id = id + "Value";
    label.className = "pw-select-label";
    caret.className = "pw-control-caret";
    caret.setAttribute("aria-hidden", "true");
    menu.id = id + "Menu";
    menu.setAttribute("popover", "manual");
    caption.id = id + "Caption";
    caption.htmlFor = trigger.id;
    trigger.setAttribute("aria-labelledby", caption.id + " " + label.id);
    trigger.setAttribute("aria-haspopup", "listbox");
    trigger.setAttribute("aria-controls", menu.id);
    menu.setAttribute("aria-labelledby", caption.id);
    trigger.append(label, caret);
    root.append(trigger, menu);
    select.hidden = true;
    select._pwPicker = bindSelect({ select, root, trigger, label, menu });
  };
})();
