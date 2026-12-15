/* isadventures — the date application form.
   Isabelle taps the days she is free, picks a few options and presses send.
   It is posted to the form endpoint in data/adventures.json, which emails John. */
(function () {
  "use strict";

  const DOW = ["M", "T", "W", "T", "F", "S", "S"];
  const TIMES = ["Morning", "Afternoon", "Evening", "All day"];
  const LENGTHS = ["A couple of hours", "Half a day", "The whole day"];
  const BUDGETS = ["Keep it cheap", "The usual", "Treat ourselves", "Surprise me"];
  const MONTHS_AHEAD = 6;

  function el(tag, attrs, ...children) {
    const node = document.createElement(tag);
    Object.entries(attrs || {}).forEach(([key, value]) => {
      if (value == null || value === false) return;
      if (key === "class") node.className = value;
      else if (key === "text") node.textContent = value;
      else node.setAttribute(key, value);
    });
    children.flat().forEach((child) => {
      if (child == null || child === false) return;
      node.appendChild(typeof child === "string" ? document.createTextNode(child) : child);
    });
    return node;
  }

  const pad = (n) => String(n).padStart(2, "0");
  const toIso = (d) => d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  const fromIso = (iso) => {
    const [y, m, d] = iso.split("-").map(Number);
    return new Date(y, m - 1, d);
  };
  const shortDate = (iso, withYear) =>
    fromIso(iso).toLocaleDateString("en-AU", {
      weekday: "short", day: "numeric", month: "short", year: withYear ? "numeric" : undefined
    }).replace(/,/g, "");

  function chipGroup(options, multi) {
    const chosen = new Set();
    const node = el("div", { class: "chips" });
    options.forEach((label) => {
      const chip = el("button", { type: "button", class: "chip", "aria-pressed": "false", text: label });
      chip.addEventListener("click", () => {
        const on = !chosen.has(label);
        if (!multi) {
          chosen.clear();
          node.querySelectorAll(".chip").forEach((c) => c.setAttribute("aria-pressed", "false"));
        }
        if (on) chosen.add(label); else chosen.delete(label);
        chip.setAttribute("aria-pressed", String(on));
      });
      node.appendChild(chip);
    });
    return { node, values: () => options.filter((o) => chosen.has(o)) };
  }

  function calendar() {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const first = new Date(today.getFullYear(), today.getMonth(), 1);
    const last = new Date(today.getFullYear(), today.getMonth() + MONTHS_AHEAD, 1);
    let view = new Date(first);
    const picked = new Set();

    const prev = el("button", { type: "button", class: "cal-nav", "aria-label": "Previous month", text: "‹" });
    const next = el("button", { type: "button", class: "cal-nav", "aria-label": "Next month", text: "›" });
    const month = el("div", { class: "cal-month", "aria-live": "polite" });
    const grid = el("div", { class: "cal-grid" });
    const summary = el("p", { class: "cal-summary" });
    const node = el("div", { class: "cal" }, el("div", { class: "cal-head" }, prev, month, next), grid, summary);

    function draw() {
      month.textContent = view.toLocaleDateString("en-AU", { month: "long", year: "numeric" });
      prev.disabled = view <= first;
      next.disabled = view >= last;
      grid.textContent = "";
      DOW.forEach((d) => grid.appendChild(el("div", { class: "cal-dow", text: d })));
      const lead = (view.getDay() + 6) % 7; // weeks start on Monday
      for (let i = 0; i < lead; i++) grid.appendChild(el("div"));
      const days = new Date(view.getFullYear(), view.getMonth() + 1, 0).getDate();
      for (let n = 1; n <= days; n++) {
        const date = new Date(view.getFullYear(), view.getMonth(), n);
        const iso = toIso(date);
        const day = el("button", {
          type: "button",
          class: "cal-day" + (date.getTime() === today.getTime() ? " is-today" : ""),
          "aria-pressed": String(picked.has(iso)),
          "aria-label": shortDate(iso, true),
          text: String(n)
        });
        day.disabled = date < today;
        day.addEventListener("click", () => {
          if (picked.has(iso)) picked.delete(iso); else picked.add(iso);
          day.setAttribute("aria-pressed", String(picked.has(iso)));
          drawSummary();
        });
        grid.appendChild(day);
      }
    }

    function drawSummary() {
      const list = [...picked].sort();
      summary.textContent = list.length
        ? "Free on: " + list.map((iso) => shortDate(iso)).join(", ")
        : "No days picked yet. Leave it empty if any day works.";
    }

    prev.addEventListener("click", () => { view = new Date(view.getFullYear(), view.getMonth() - 1, 1); draw(); });
    next.addEventListener("click", () => { view = new Date(view.getFullYear(), view.getMonth() + 1, 1); draw(); });
    draw();
    drawSummary();
    return { node, values: () => [...picked].sort() };
  }

  function field(label, hint, ...content) {
    return el("div", { class: "field" },
      el("span", { class: "field-label", text: label }),
      hint ? el("span", { class: "field-hint", text: hint }) : null,
      ...content
    );
  }

  window.DateApplication = function (mount, opts) {
    const endpoint = (opts.endpoint || "").trim();
    mount.textContent = "";

    let adventureOf;
    let adventureNode;
    if (opts.fixed) {
      adventureNode = el("div", { class: "applying-for", text: opts.fixed });
      adventureOf = () => opts.fixed;
    } else {
      const select = el("select", { "aria-label": "Which adventure" },
        opts.adventures.map((a) => el("option", { value: a.name, text: a.name, selected: a.slug === opts.preselect ? "" : null })),
        el("option", { value: "Surprise me", text: "Surprise me" })
      );
      adventureNode = select;
      adventureOf = () => select.value;
    }

    const cal = calendar();
    const times = chipGroup(TIMES, true);
    const lengths = chipGroup(LENGTHS, false);
    const budgets = chipGroup(BUDGETS, false);
    const amount = el("input", { type: "number", inputmode: "numeric", min: "0", step: "5", placeholder: "e.g. 60", "aria-label": "Budget in dollars" });
    const note = el("textarea", { placeholder: "A place, a craving, a little note...", "aria-label": "Anything else" });
    const trap = el("input", { type: "text", name: "_gotcha", tabindex: "-1", autocomplete: "off" });
    const submit = el("button", { type: "submit", class: "btn", text: "Send my application ♡" });
    const status = el("p", { class: "status", role: "status" });
    const preview = el("pre", { class: "preview", hidden: "" });

    const form = el("form", { novalidate: "" },
      el("p", { class: "eyebrow", text: "Date application form" }),
      el("h2", { text: "Let's do this next" }),
      el("p", { class: "hint", text: "Fill this in and it lands in my inbox. I will take it from there." }),
      field("Applying for", null, adventureNode),
      field("When are you free?", "Tap every day that works.", cal.node),
      field("What time of day?", "Pick as many as you like.", times.node),
      field("How big a day?", null, lengths.node),
      field("Budget", null, budgets.node,
        el("label", { class: "money" }, "or name a number: $", amount)),
      field("Anything else?", null, note),
      el("div", { class: "trap", "aria-hidden": "true" }, trap),
      submit, status, preview
    );
    mount.appendChild(form);

    function collect() {
      const dates = cal.values();
      const budget = budgets.values()[0];
      const dollars = amount.value.trim();
      const budgetText = [budget, dollars ? "$" + dollars : null].filter(Boolean).join(", ");
      return {
        Adventure: adventureOf(),
        Dates: dates.length ? dates.map((iso) => shortDate(iso, true)).join(", ") : "Any day works",
        "Time of day": times.values().join(", ") || "No preference",
        "How big a day": lengths.values()[0] || "No preference",
        Budget: budgetText || "No preference",
        Note: note.value.trim() || "(none)"
      };
    }

    function asEmail(fields) {
      const width = Math.max(...Object.keys(fields).map((k) => k.length)) + 2;
      const lines = Object.entries(fields).map(([k, v]) => (k + ":").padEnd(width + 1) + v);
      return ["New date application ♡", "", ...lines, "", "Status: waiting for John to organise"].join("\n");
    }

    function thanks() {
      mount.textContent = "";
      const again = el("button", { type: "button", class: "btn btn-quiet", text: "Send another" });
      again.addEventListener("click", () => window.DateApplication(mount, opts));
      mount.appendChild(
        el("div", { class: "thanks" },
          el("img", { src: (opts.root || "") + "assets/icons/flower.svg", alt: "", width: 64, height: 64 }),
          el("h2", { text: "Application received ♡" }),
          el("p", { text: "I will organise something for us." }),
          again
        )
      );
    }

    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (submit.disabled) return;
      if (trap.value) return; // filled in by a bot, not a person
      const fields = collect();

      if (!endpoint) {
        status.textContent = "Not connected to email yet. This is what would be sent:";
        preview.textContent = "Subject: [isadventures] Date application: " + fields.Adventure + "\n\n" + asEmail(fields);
        preview.hidden = false;
        return;
      }

      submit.disabled = true;
      submit.textContent = "Sending...";
      status.textContent = "";
      try {
        const response = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify(Object.assign({ _subject: "[isadventures] Date application: " + fields.Adventure }, fields))
        });
        if (!response.ok) throw new Error("HTTP " + response.status);
        thanks();
      } catch (error) {
        status.textContent = "That did not send. Please try again, or just message me ♡";
        submit.disabled = false;
        submit.textContent = "Try again";
      }
    });
  };
})();
