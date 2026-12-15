/* isadventures — reads data/adventures.json and draws the home, adventure and apply pages. */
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

  const flower = (cls) => el("img", { src: root + "assets/icons/flower.svg", alt: "", class: cls, width: 24, height: 24 });

  function footer() {
    return el("footer", { class: "footer" }, el("p", { text: "made with love ♡" }));
  }

  /* ---------- home ---------- */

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
        el("a", { class: "panel panel-link", href: "adventures/" + a.slug + "/" },
          el("strong", { text: a.next.title || a.name }),
          el("br"),
          el("span", { class: "pill", text: dateLabel(a.next) })
        )
      );
    } else {
      nextBox.appendChild(
        el("div", { class: "panel" },
          el("p", { class: "quiet", text: "Nothing planned yet. Pick one below and tell me when you are free ♡" })
        )
      );
    }

    const grid = document.getElementById("grid");
    grid.textContent = "";
    data.adventures.forEach((a) => {
      grid.appendChild(
        el("a", { class: "tile", href: "adventures/" + a.slug + "/", "aria-label": a.name },
          el("span", { class: "tile-top" }, el("span", { class: "tile-num", text: a.id }), flower()),
          el("span", { class: "tile-art" },
            el("img", { src: "assets/illustrations/" + a.slug + ".svg", alt: "", width: 120, height: 120, loading: "lazy" })
          ),
          el("span", { class: "tile-name", text: a.short || a.name })
        )
      );
    });
  }

  /* ---------- adventure ---------- */

  function planSection(a) {
    const section = el("section", {}, el("h2", { text: "Our next adventure" }));
    const next = a.next;
    if (!next) {
      section.appendChild(
        el("div", { class: "panel" },
          el("p", { class: "quiet", text: "Nothing planned yet. Fill in the date application below and I will organise it." })
        )
      );
      return section;
    }
    section.appendChild(el("p", {}, el("strong", { text: next.title || a.name })));
    section.appendChild(el("span", { class: "pill", text: dateLabel(next) }));
    if (next.schedule && next.schedule.length) {
      section.appendChild(
        el("div", { class: "itinerary" },
          el("div", { class: "itinerary-head", text: "The plan" }),
          el("ul", {}, next.schedule.map((row) => el("li", { text: row.time + " | " + row.what })))
        )
      );
    }
    if (next.notes) section.appendChild(el("p", { text: next.notes }));
    if (next.bring && next.bring.length) {
      section.appendChild(el("h3", { style: "margin-top:28px", text: "Things to bring" }));
      section.appendChild(el("ul", { class: "list" }, next.bring.map((item) => el("li", { text: item }))));
    }
    return section;
  }

  function renderAdventure(data) {
    const a = data.adventures.find((x) => x.slug === body.dataset.adventure);
    if (!a) {
      app.textContent = "";
      app.appendChild(el("p", {}, "This adventure has wandered off. ", el("a", { href: root, text: "Back to isadventures" })));
      return;
    }
    document.title = a.name + " · isadventures";
    app.textContent = "";
    app.append(
      el("div", { class: "topbar" }, el("a", { href: root, text: "‹ isadventures" }), flower()),
      el("p", { class: "eyebrow", text: "isadventures · " + a.id }),
      el("h1", { text: a.name }),
      el("p", { class: "lede", text: a.tagline }),
      el("div", { class: "art-panel" },
        el("img", { src: root + "assets/illustrations/" + a.slug + ".svg", alt: "", width: 240, height: 240 })
      ),
      ...(a.intro || []).map((text) => el("p", { text })),
      el("a", { class: "btn", href: "#apply", text: "Let's do this next ♡" }),
      planSection(a)
    );
    if (a.ideas && a.ideas.length) {
      app.append(
        el("h2", { text: "Other little ideas" }),
        el("ul", { class: "list" }, a.ideas.map((text) => el("li", { text })))
      );
    }
    if (a.past && a.past.length) {
      app.append(
        el("h2", { text: "Ones we have done" }),
        el("ul", { class: "list" }, a.past.map((text) => el("li", { text })))
      );
    }
    const mount = el("section", { id: "apply", class: "application" });
    app.append(mount, footer());
    window.DateApplication(mount, {
      root,
      endpoint: data.site && data.site.formEndpoint,
      adventures: data.adventures,
      fixed: a.name
    });
  }

  /* ---------- apply ---------- */

  function renderApply(data) {
    const mount = document.getElementById("apply");
    const wanted = new URLSearchParams(location.search).get("for");
    window.DateApplication(mount, {
      root,
      endpoint: data.site && data.site.formEndpoint,
      adventures: data.adventures,
      preselect: wanted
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
