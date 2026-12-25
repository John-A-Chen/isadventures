/* Opens the locked site with the key from a card (the part of the address after #k=). */
(function () {
  "use strict";

  const STORE = "isadventures-key";
  const script = document.currentScript;
  const root = new URL(script.dataset.root || "./", location.href).href;
  const main = document.querySelector("main");
  const encoder = new TextEncoder();

  // These two printed cards have each other's back, so their codes swap.
  // Only an address from a card (with a key) swaps; links inside the site do not.
  const SWAPPED = { dancing: "coastal", coastal: "dancing" };

  const keyFromAddress = () => /^#k=([\w-]{22})$/.exec(location.hash)?.[1];
  const savedKey = () => { try { return localStorage.getItem(STORE); } catch { return null; } };
  const saveKey = (key) => { try { localStorage.setItem(STORE, key); } catch { /* this page still opens */ } };

  // Another card tapped while this page is open only changes the hash, so load again.
  window.addEventListener("hashchange", () => { if (/^#k=/.test(location.hash)) location.reload(); });

  function message(...lines) {
    document.querySelector(".header-request")?.remove();
    main.replaceChildren(...lines.map((line, index) => {
      const node = document.createElement(index ? "p" : "h1");
      node.textContent = line;
      return node;
    }));
    const flower = document.createElement("img");
    flower.src = root + "assets/icons/flower.svg";
    flower.alt = "";
    flower.width = flower.height = 88;
    main.prepend(flower);
    main.classList.add("letter", "locked");
  }

  async function contentKey(key) {
    const raw = Uint8Array.from(atob(key.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
    const base = await crypto.subtle.importKey("raw", raw, "HKDF", false, ["deriveKey"]);
    return crypto.subtle.deriveKey(
      { name: "HKDF", hash: "SHA-256", salt: new Uint8Array(), info: encoder.encode("isadventures content") },
      base, { name: "AES-GCM", length: 256 }, false, ["decrypt"]);
  }
  const decrypt = (key, bytes) =>
    crypto.subtle.decrypt({ name: "AES-GCM", iv: bytes.slice(0, 12) }, key, bytes.slice(12));

  async function download(name, options) {
    const response = await fetch(root + "locked/" + name, options);
    if (!response.ok) throw new Error("HTTP " + response.status);
    return response.arrayBuffer();
  }

  async function start() {
    const offered = keyFromAddress();
    if (location.hash.startsWith("#k=")) history.replaceState(null, "", location.pathname + location.search);
    const swap = offered && SWAPPED[document.body.dataset.adventure];
    if (swap) {
      document.body.dataset.adventure = swap;
      history.replaceState(null, "", root + "adventures/" + swap + "/");
    }
    const candidates = [...new Set([offered, savedKey()])].filter(Boolean);
    if (!candidates.length) {
      message("This one’s just for us", "Tap one of your cards to open it ♡");
      return;
    }

    const locked = await download("site.bin", { cache: "no-cache" });
    let key, site;
    for (const candidate of candidates) {
      try {
        key = await contentKey(candidate);
        site = JSON.parse(new TextDecoder().decode(await decrypt(key, locked)));
        saveKey(candidate);
        break;
      } catch { /* not this key */ }
    }
    if (!site) {
      message("That key didn’t fit", "Try tapping your card again ♡");
      return;
    }

    const blobs = new Map();
    const types = { png: "image/png", webp: "image/webp" };
    window.vault = {
      data: (path) => site.data[path],
      blob(path) {
        if (!blobs.has(path)) {
          blobs.set(path, download(site.files[path])
            .then((bytes) => decrypt(key, bytes))
            .then((bytes) => new Blob([bytes], { type: types[path.split(".").pop()] || "image/jpeg" }))
            .catch((error) => { blobs.delete(path); throw error; }));
        }
        return blobs.get(path);
      }
    };

    const folder = new URL(root).pathname;
    let path = decodeURIComponent(location.pathname.slice(folder.length));
    if (!path || path.endsWith("/")) path += "index.html";
    const page = site.pages[path];
    document.title = page.title.replace(/&amp;/g, "&");
    main.innerHTML = page.main;
    if (!document.body.dataset.page) return;
    for (const code of site.scripts) {
      const run = document.createElement("script");
      run.textContent = code;
      document.body.append(run);
    }
  }

  if (!window.crypto?.subtle) message("This browser can’t open it", "Try Chrome or Samsung Internet ♡");
  else start().catch(() => message("This page didn’t load", "Check your connection, then refresh ♡"));
})();
