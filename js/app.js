/* isadventures — reads data/adventures.json and draws the home, date and apply pages. */
(function () {
  "use strict";

  const body = document.body;
  const root = body.dataset.root || "";
  const page = body.dataset.page;
  const app = document.getElementById("app");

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

  function parseDate(iso) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || "");
    return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null;
  }

  function dateLabel(next) {
    const d = parseDate(next.date);
    if (d) {
      return d.toLocaleDateString("en-AU", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
    }
    return next.dateLabel || "Date to be decided";
  }

  /* A photo, or a dashed placeholder until "image" is filled in for that date. */
  function photo(a, cls) {
    if (a.image) {
      return el("div", { class: "photo " + cls }, el("img", { src: root + a.image, alt: "", loading: "lazy" }));
    }
    return el("div", { class: "photo is-empty " + cls },
      el("img", { src: root + "assets/icons/flower.svg", alt: "" }),
      el("span", { text: "Photo" })
    );
  }

  const footer = () => el("footer", { class: "footer" }, el("p", { text: "made with love ♡" }));

  /* ---------- home ---------- */

  function tile(a) {
    return el("a", { class: "tile", href: "adventures/" + a.slug + "/", "aria-label": a.name },
      photo(a, ""),
      el("span", { class: "tile-text" },
        el("span", { class: "tile-num", text: a.id }),
        el("span", { class: "tile-name", text: a.short || a.name })
      )
    );
  }

  function renderHome(data) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const planned = data.adventures
      .filter((a) => a.next)
      .map((a) => ({ a, d: parseDate(a.next.date) }))
      .filter((x) => !x.d || x.d >= today)
      .sort((x, y) => (x.d ? x.d.getTime() : Infinity) - (y.d ? y.d.getTime() : Infinity));

    const nextBox = document.getElementById("next");
    nextBox.textContent = "";
    if (planned.length) {
      const { a } = planned[0];
      nextBox.appendChild(
        el("a", { class: "panel", href: "adventures/" + a.slug + "/" },
          el("strong", { text: a.next.title || a.name }),
          el("br"),
          el("span", { class: "pill", text: dateLabel(a.next) })
        )
      );
    } else {
      nextBox.appendChild(el("div", { class: "panel" }, el("p", { class: "quiet", text: "Nothing booked yet. Pick one and tell me when you are free ♡" })));
    }

    const fill = (id, group) => {
      const grid = document.getElementById(id);
      grid.textContent = "";
      data.adventures.filter((a) => (a.group || "adventure") === group).forEach((a) => grid.appendChild(tile(a)));
    };
    fill("grid-adventures", "adventure");
    fill("grid-classics", "classic");
  }

  /* ---------- one date ---------- */

  function voucher(a) {
    return el("div", { class: "voucher" },
      el("div", { class: "voucher-head" }, el("span", { text: "Date voucher" }), el("span", { text: "No. " + a.id })),
      el("dl", {}, (a.details || []).map(([label, value]) =>
        el("div", { class: "row" }, el("dt", { text: label }), el("dd", { text: value }))
      )),
      el("div", { class: "voucher-foot", text: "Admit two · use it as many times as you like" })
    );
  }

  function nextPlan(a) {
    const next = a.next;
    if (!next) return [el("p", { class: "quiet", text: "Nothing booked yet." })];
    const parts = [
      el("p", {}, el("strong", { text: next.title || a.name })),
      el("span", { class: "pill", text: dateLabel(next) })
    ];
    if (next.schedule && next.schedule.length) {
      parts.push(el("div", { class: "itinerary" },
        el("ul", {}, next.schedule.map((row) => el("li", { text: row.time + " | " + row.what })))
      ));
    }
    if (next.notes) parts.push(el("p", { text: next.notes }));
    if (next.bring && next.bring.length) {
      parts.push(el("ul", { class: "list" }, next.bring.map((item) => el("li", { text: "Bring: " + item }))));
    }
    return parts;
  }

  function renderAdventure(data) {
    const a = data.adventures.find((x) => x.slug === body.dataset.adventure);
    if (!a) {
      app.textContent = "";
      app.appendChild(el("p", {}, "This date has wandered off. ", el("a", { href: root, text: "Back to isadventures" })));
      return;
    }
    document.title = a.name + " · isadventures";
    app.textContent = "";
    app.append(
      photo(a, "photo-hero"),
      el("h1", { text: a.name }),
      el("p", { class: "lede", text: a.tagline }),
      ...(a.intro || []).map((text) => el("p", { text })),
      voucher(a),
      el("h2", { class: "label", text: "Next one" }),
      ...nextPlan(a)
    );
    if (a.ideas && a.ideas.length) {
      app.append(el("h2", { class: "label", text: "Ideas" }), el("ul", { class: "list" }, a.ideas.map((text) => el("li", { text }))));
    }
    if (a.past && a.past.length) {
      app.append(el("h2", { class: "label", text: "Ones we have done" }), el("ul", { class: "list" }, a.past.map((text) => el("li", { text }))));
    }

    const form = el("div");
    const section = el("section", { id: "apply", class: "application" }, el("h2", { text: "Apply for this date" }), form);
    app.append(section, footer());
    window.DateApplication(form, {
      root,
      endpoint: data.site && data.site.formEndpoint,
      adventures: data.adventures,
      fixed: a.name
    });

    // The bottom bar gets out of the way once the form is on screen.
    if ("IntersectionObserver" in window) {
      new IntersectionObserver((entries) => {
        body.classList.toggle("dock-hidden", entries[0].isIntersecting);
      }, { rootMargin: "0px 0px -25% 0px" }).observe(section);
    }
    if (location.hash === "#apply") section.scrollIntoView();
  }

  /* ---------- apply ---------- */

  function renderApply(data) {
    window.DateApplication(document.getElementById("apply-form"), {
      root,
      endpoint: data.site && data.site.formEndpoint,
      adventures: data.adventures,
      preselect: new URLSearchParams(location.search).get("for")
    });
  }

  fetch(root + "data/adventures.json", { cache: "no-cache" })
    .then((response) => {
      if (!response.ok) throw new Error("HTTP " + response.status);
      return response.json();
    })
    .then((data) => {
      if (page === "home") renderHome(data);
      else if (page === "adventure") renderAdventure(data);
      else if (page === "apply") renderApply(data);
    })
    .catch(() => {
      const target = document.querySelector(".loading");
      if (target) target.textContent = "This page did not load properly. Try refreshing ♡";
    });
})();
