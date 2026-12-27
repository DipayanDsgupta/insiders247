import zlib from "node:zlib";

interface ZipInputFile {
  name: string;
  content: Buffer | string;
}

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i += 1) {
    let c = i;
    for (let k = 0; k < 8; k += 1) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(buf: Buffer): number {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) {
    crc = CRC_TABLE[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, "ascii");
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function generateClipperIconPng(
  size = 128,
  badgeRgb: [number, number, number] = [79, 70, 229]
): Buffer {
  // RGBA PNG: Insiders247 rounded badge with clean white inner emblem
  const rows: Buffer[] = [];
  const radius = size * 0.22;
  const center = (size - 1) / 2;

  for (let y = 0; y < size; y += 1) {
    const row = Buffer.alloc(1 + size * 4);
    row[0] = 0; // filter None
    for (let x = 0; x < size; x += 1) {
      const idx = 1 + x * 4;
      const dx = Math.max(0, Math.abs(x - center) - (center - radius));
      const dy = Math.max(0, Math.abs(y - center) - (center - radius));
      const inBadge = dx * dx + dy * dy <= radius * radius;

      if (!inBadge) {
        row[idx] = 0;
        row[idx + 1] = 0;
        row[idx + 2] = 0;
        row[idx + 3] = 0;
        continue;
      }

      // Draw crisp white link/bolt mark inside the badge
      const nx = x / size;
      const ny = y / size;
      const inFrame =
        nx >= 0.27 &&
        nx <= 0.73 &&
        ny >= 0.27 &&
        ny <= 0.73 &&
        (nx <= 0.36 || nx >= 0.64 || ny <= 0.36 || ny >= 0.64);
      const inBar = nx >= 0.42 && nx <= 0.58 && ny >= 0.45 && ny <= 0.55;

      if (inFrame || inBar) {
        row[idx] = 255;
        row[idx + 1] = 255;
        row[idx + 2] = 255;
        row[idx + 3] = 255;
      } else {
        row[idx] = badgeRgb[0];
        row[idx + 1] = badgeRgb[1];
        row[idx + 2] = badgeRgb[2];
        row[idx + 3] = 255;
      }
    }
    rows.push(row);
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const idat = zlib.deflateSync(Buffer.concat(rows));
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", idat),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
}

export function buildZipArchive(files: ZipInputFile[]): Buffer {
  const localParts: Buffer[] = [];
  const centralParts: Buffer[] = [];
  let offset = 0;

  for (const file of files) {
    const nameBuf = Buffer.from(file.name, "utf8");
    const raw = Buffer.isBuffer(file.content)
      ? file.content
      : Buffer.from(file.content, "utf8");
    const compressed = zlib.deflateRawSync(raw);
    const fileCrc = crc32(raw);

    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(20, 4); // version needed
    localHeader.writeUInt16LE(0, 6); // general purpose flags
    localHeader.writeUInt16LE(8, 8); // compression method: deflate
    localHeader.writeUInt16LE(0, 10);
    localHeader.writeUInt16LE(0, 12);
    localHeader.writeUInt32LE(fileCrc, 14);
    localHeader.writeUInt32LE(compressed.length, 18);
    localHeader.writeUInt32LE(raw.length, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28);

    localParts.push(localHeader, nameBuf, compressed);

    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0);
    centralHeader.writeUInt16LE(20, 4); // version made by
    centralHeader.writeUInt16LE(20, 6); // version needed
    centralHeader.writeUInt16LE(0, 8);
    centralHeader.writeUInt16LE(8, 10); // deflate
    centralHeader.writeUInt16LE(0, 12);
    centralHeader.writeUInt16LE(0, 14);
    centralHeader.writeUInt32LE(fileCrc, 16);
    centralHeader.writeUInt32LE(compressed.length, 20);
    centralHeader.writeUInt32LE(raw.length, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt16LE(0, 30);
    centralHeader.writeUInt16LE(0, 32);
    centralHeader.writeUInt16LE(0, 34);
    centralHeader.writeUInt16LE(0, 36);
    centralHeader.writeUInt32LE(0, 38);
    centralHeader.writeUInt32LE(offset, 42);

    centralParts.push(centralHeader, nameBuf);
    offset += localHeader.length + nameBuf.length + compressed.length;
  }

  const centralDir = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(files.length, 8);
  eocd.writeUInt16LE(files.length, 10);
  eocd.writeUInt32LE(centralDir.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, centralDir, eocd]);
}

export function resolvePortalOriginFromRequest(request: {
  headers: Headers;
  nextUrl: { protocol: string; origin: string };
}): string {
  const forwardedHost = request.headers
    .get("x-forwarded-host")
    ?.split(",")[0]
    ?.trim();
  const host = forwardedHost || request.headers.get("host")?.trim();
  const forwardedProto = request.headers
    .get("x-forwarded-proto")
    ?.split(",")[0]
    ?.trim();
  const protocol =
    forwardedProto ||
    request.nextUrl.protocol.replace(/:$/, "") ||
    (host && /^(localhost|127\.0\.0\.1)(:|$)/i.test(host) ? "http" : "https");

  if (host) {
    return `${protocol}://${host}`;
  }
  return request.nextUrl.origin;
}

export function buildClipperExtensionZip(defaultPortalUrl: string): Buffer {
  const cleanDefaultOrigin = defaultPortalUrl.replace(/\/+$/, "");

  const manifestJson = JSON.stringify(
    {
      manifest_version: 3,
      name: "Insiders247 Job Clipper",
      version: "1.0.2",
      description:
        "Clip Mercor, micro1, LinkedIn, or partner job pages directly into Insiders247 Admin in 1 click.",
      icons: {
        "128": "icon128.png",
      },
      action: {
        default_popup: "popup.html",
        default_title: "Send to Insiders247 Admin",
      },
      permissions: ["activeTab", "scripting", "storage", "tabs"],
      host_permissions: [
        "https://*/*",
        "http://localhost/*",
        "http://127.0.0.1/*",
      ],
    },
    null,
    2
  );

  const configJson = JSON.stringify(
    {
      defaultPortalUrl: cleanDefaultOrigin,
    },
    null,
    2
  );

  const popupHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Insiders247 Job Clipper</title>
  <style>
    * { box-sizing: border-box; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; }
    body { width: 320px; margin: 0; padding: 14px; background: #f8fafc; color: #0f172a; }
    .header { display: flex; align-items: center; gap: 10px; margin-bottom: 12px; }
    .badge { width: 32px; height: 32px; border-radius: 8px; background: #4f46e5; color: #fff; font-weight: 800; font-size: 12px; display: flex; align-items: center; justify-content: center; }
    h1 { font-size: 14px; margin: 0; font-weight: 700; }
    p.sub { font-size: 11px; margin: 2px 0 0; color: #475569; }
    label { display: block; font-size: 11px; font-weight: 600; color: #334155; margin-bottom: 4px; }
    input { width: 100%; padding: 8px 10px; border: 1px solid #cbd5e1; border-radius: 8px; font-size: 12px; background: #fff; color: #0f172a; }
    input:focus { outline: none; border-color: #4f46e5; }
    button { margin-top: 12px; width: 100%; border: 0; border-radius: 999px; background: #4f46e5; color: #fff; padding: 10px 14px; font-size: 13px; font-weight: 600; cursor: pointer; }
    button:hover { background: #4338ca; }
    button:disabled { opacity: 0.6; cursor: wait; }
    .status { margin-top: 10px; font-size: 11px; line-height: 1.4; border-radius: 8px; padding: 8px 10px; display: none; }
    .status.ok { display: block; background: #ecfdf5; color: #065f46; border: 1px solid #a7f3d0; }
    .status.err { display: block; background: #fef2f2; color: #991b1b; border: 1px solid #fecaca; }
  </style>
</head>
<body>
  <div class="header">
    <div class="badge">247</div>
    <div>
      <h1>Insiders247 Job Clipper</h1>
      <p class="sub">Import current tab into Admin Portal</p>
    </div>
  </div>
  <label for="portalUrl">Insiders247 Portal URL</label>
  <input id="portalUrl" type="url" placeholder="https://insiders247.com" />
  <button id="clipBtn" type="button">Clip Current Job to Admin</button>
  <div id="status" class="status"></div>
  <script src="popup.js"></script>
</body>
</html>`;

  const popupJs = `const portalInput = document.getElementById("portalUrl");
const clipBtn = document.getElementById("clipBtn");
const statusEl = document.getElementById("status");

function setStatus(msg, isError = false) {
  statusEl.textContent = msg;
  statusEl.className = "status " + (isError ? "err" : "ok");
}

async function loadInitialConfig() {
  let fallbackUrl = "https://insiders247.com";
  try {
    const res = await fetch(chrome.runtime.getURL("config.json"));
    const cfg = await res.json();
    if (cfg && cfg.defaultPortalUrl) {
      fallbackUrl = cfg.defaultPortalUrl;
    }
  } catch {
    // fallback default
  }

  chrome.storage.local.get(["portalUrl"], (stored) => {
    portalInput.value = (stored && stored.portalUrl) || fallbackUrl;
  });
}

function captureJobSnapshotFromTab() {
  // Runs inside the active job tab as the human user
  const metaEls = Array.from(
    document.querySelectorAll(
      'title, meta[name="description"], meta[property^="og:"], meta[name^="twitter:"], link[rel="canonical"]'
    )
  ).map((el) => el.outerHTML);

  const searchParams = new URLSearchParams(window.location.search || "");
  const queryListingId = searchParams.get("listingId") || "";

  const jsonScripts = Array.from(
    document.querySelectorAll(
      'script#__NEXT_DATA__, script[type="application/ld+json"]'
    )
  )
    .filter((el) => {
      if (el.id !== "__NEXT_DATA__" || !queryListingId) return true;
      try {
        const parsed = JSON.parse(el.textContent || "{}");
        const roleId = parsed && parsed.props && parsed.props.pageProps && parsed.props.pageProps.role && parsed.props.pageProps.role.listingId;
        return !roleId || roleId === queryListingId;
      } catch {
        return true;
      }
    })
    .map((el) => el.outerHTML);

  const refInput = document.querySelector(
    '[data-test="listing-description-page"] input[value*="t.mercor.com"], input[value*="t.mercor.com"]'
  );
  const ogUrlEl = document.querySelector('meta[property="og:url"]');
  const canonicalEl = document.querySelector('link[rel="canonical"]');

  const ogUrl = ogUrlEl ? ogUrlEl.getAttribute("content") || "" : "";
  const mercorShort =
    refInput && "value" in refInput ? String(refInput.value || "").trim() : "";

  const bestUrl =
    mercorShort ||
    (/referralCode=/i.test(ogUrl) ? ogUrl : "") ||
    window.location.href;

  const mainEl =
    document.querySelector('#listing-details, [data-test="listing-description-page"]') ||
    document.querySelector("article, main") ||
    document.body;
  const clone = mainEl ? mainEl.cloneNode(true) : null;
  if (clone && clone.querySelectorAll) {
    clone
      .querySelectorAll("script, style, noscript, iframe, svg")
      .forEach((node) => node.remove());
    clone.querySelectorAll("h2, h3").forEach((h) => {
      const t = (h.textContent || "").trim();
      if (/^(similar opportunities|one interview, real results)/i.test(t) && h.parentElement) {
        h.parentElement.remove();
      }
    });
  }

  const compactHtml =
    "<!DOCTYPE html><html><head>" +
    metaEls.join("") +
    "</head><body>" +
    (mercorShort
      ? '<input value="' + mercorShort.replace(/"/g, "&quot;") + '">'
      : "") +
    (clone ? clone.innerHTML : "") +
    jsonScripts.join("") +
    "</body></html>";

  return {
    url: bestUrl,
    canonicalUrl: canonicalEl ? canonicalEl.getAttribute("href") || "" : "",
    rawHtml: compactHtml,
    clippedAt: Date.now(),
  };
}

function waitForTabComplete(tabId) {
  return new Promise((resolve) => {
    chrome.tabs.get(tabId, (tab) => {
      if (tab && tab.status === "complete") {
        resolve();
        return;
      }
      const listener = (updatedId, info) => {
        if (updatedId === tabId && info.status === "complete") {
          chrome.tabs.onUpdated.removeListener(listener);
          resolve();
        }
      };
      chrome.tabs.onUpdated.addListener(listener);
      setTimeout(() => {
        chrome.tabs.onUpdated.removeListener(listener);
        resolve();
      }, 10000);
    });
  });
}

clipBtn.addEventListener("click", async () => {
  const rawPortal = (portalInput.value || "").trim().replace(/\\/+$/, "");
  let portalOrigin = "";
  try {
    const parsed = new URL(rawPortal);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      throw new Error("Invalid protocol");
    }
    portalOrigin = parsed.origin;
  } catch {
    setStatus("Enter a valid http:// or https:// portal URL.", true);
    return;
  }

  chrome.storage.local.set({ portalUrl: portalOrigin });
  clipBtn.disabled = true;
  setStatus("Reading job page...");

  try {
    const [activeTab] = await chrome.tabs.query({
      active: true,
      currentWindow: true,
    });
    if (!activeTab || !activeTab.id) {
      throw new Error("No active browser tab found.");
    }
    if (!/^https?:\\/\\//i.test(activeTab.url || "")) {
      throw new Error("Open a job page (http/https) first.");
    }

    const [{ result: snapshot }] = await chrome.scripting.executeScript({
      target: { tabId: activeTab.id },
      func: captureJobSnapshotFromTab,
    });

    if (!snapshot || !snapshot.rawHtml) {
      throw new Error("Could not capture job details from this tab.");
    }

    setStatus("Opening Insiders247 Admin...");
    const adminUrl = portalOrigin + "/admin";
    const existingTabs = await chrome.tabs.query({
      url: [portalOrigin + "/admin*"],
    });

    let targetTab = existingTabs && existingTabs[0];
    if (targetTab && targetTab.id) {
      await chrome.tabs.update(targetTab.id, { active: true });
      await chrome.windows.update(targetTab.windowId, { focused: true });
    } else {
      targetTab = await chrome.tabs.create({ url: adminUrl, active: true });
    }

    await waitForTabComplete(targetTab.id);

    await chrome.scripting.executeScript({
      target: { tabId: targetTab.id },
      args: [snapshot],
      func: (payload) => {
        localStorage.setItem(
          "insiders247_clip_payload",
          JSON.stringify(payload)
        );
        window.dispatchEvent(
          new CustomEvent("insiders247:clip", { detail: payload })
        );
      },
    });

    setStatus("Sent! Switching to Admin Portal.");
    setTimeout(() => window.close(), 450);
  } catch (err) {
    setStatus(
      err && err.message ? err.message : "Failed to clip job page.",
      true
    );
  } finally {
    clipBtn.disabled = false;
  }
});

loadInitialConfig();
`;

  const readmeTxt = `Insiders247 Chrome Job Clipper
=============================

Install in Chrome (takes ~20 seconds):
1. Unzip this folder somewhere permanent (e.g. Documents\\insiders247-clipper).
2. Open Chrome and go to: chrome://extensions
3. Turn ON "Developer mode" (top-right toggle).
4. Click "Load unpacked" and select the unzipped folder.

How to use:
- Open any Mercor, micro1, LinkedIn, or partner job page in Chrome.
- Click the Insiders247 Clipper icon in your Chrome toolbar.
- Click "Clip Current Job to Admin" — your Admin tab opens and auto-fills every field automatically.
- Works on localhost, *.up.railway.app, or insiders247.com (editable anytime in the extension popup).
`;

  return buildZipArchive([
    { name: "manifest.json", content: manifestJson },
    { name: "config.json", content: configJson },
    { name: "popup.html", content: popupHtml },
    { name: "popup.js", content: popupJs },
    { name: "icon128.png", content: generateClipperIconPng(128, [79, 70, 229]) },
    { name: "README.txt", content: readmeTxt },
  ]);
}

export function buildMercorBetaExtensionZip(defaultPortalUrl: string): Buffer {
  const cleanDefaultOrigin = defaultPortalUrl.replace(/\/+$/, "");

  const manifestJson = JSON.stringify(
    {
      manifest_version: 3,
      name: "Insiders247 Mercor Bulk Sync (Beta)",
      version: "0.9.4",
      description:
        "Beta: Multi-page Mercor Explore sync — posts unpublished jobs, auto-reopens returning roles, and safely soft-archives expired roles.",
      icons: {
        "128": "icon128.png",
      },
      background: {
        service_worker: "background.js",
      },
      action: {
        default_popup: "popup.html",
        default_title: "Insiders247 Mercor Bulk Sync (Beta)",
      },
      permissions: ["activeTab", "scripting", "storage", "tabs"],
      host_permissions: [
        "https://*/*",
        "http://localhost/*",
        "http://127.0.0.1/*",
      ],
    },
    null,
    2
  );

  const configJson = JSON.stringify(
    {
      defaultPortalUrl: cleanDefaultOrigin,
    },
    null,
    2
  );

  const backgroundJs = `const STATE_KEY = "mercorBetaState";

const DEFAULT_STATE = {
  running: false,
  stopRequested: false,
  currentPage: 1,
  pagesScanned: 0,
  totalFound: 0,
  queued: 0,
  processed: 0,
  created: 0,
  reopened: 0,
  archived: 0,
  skipped: 0,
  failed: 0,
  currentTitle: "",
  message: "",
  recentResults: [],
};

async function setState(patch) {
  const cur = await getState();
  const next = { ...cur, ...patch };
  await chrome.storage.local.set({ [STATE_KEY]: next });
  return next;
}

async function getState() {
  const res = await chrome.storage.local.get([STATE_KEY]);
  return { ...DEFAULT_STATE, ...(res && res[STATE_KEY] ? res[STATE_KEY] : {}) };
}

function waitForTabComplete(tabId, timeoutMs = 12000) {
  return new Promise((resolve) => {
    chrome.tabs.get(tabId, (tab) => {
      if (!tab || tab.status === "complete") {
        resolve();
        return;
      }
      const listener = (updatedId, info) => {
        if (updatedId === tabId && info.status === "complete") {
          chrome.tabs.onUpdated.removeListener(listener);
          resolve();
        }
      };
      chrome.tabs.onUpdated.addListener(listener);
      setTimeout(() => {
        chrome.tabs.onUpdated.removeListener(listener);
        resolve();
      }, timeoutMs);
    });
  });
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function scanExploreCardsInTab(autoScroll) {
  if (autoScroll) {
    for (let i = 0; i < 4; i += 1) {
      window.scrollBy(0, window.innerHeight * 0.85);
      await new Promise((r) => setTimeout(r, 500));
    }
    window.scrollTo(0, 0);
  }

  const seen = new Map();

  function addCandidate(listId, titleGuess) {
    if (!listId || seen.has(listId)) return;
    const cleanTitle = String(titleGuess || "").replace(/\\s+/g, " ").trim().slice(0, 140);
    seen.set(listId, {
      listId,
      url: "https://work.mercor.com/jobs/" + listId,
      title: cleanTitle || listId,
    });
  }

  // 1) Primary: Mercor /explore listing cards (<a data-test="listing-card" href=".../explore?listingId=list_...">)
  const exploreCards = Array.from(
    document.querySelectorAll('a[data-test="listing-card"][href*="list_"]')
  );

  for (const a of exploreCards) {
    const rawHref = a.getAttribute("href") || "";
    const match = rawHref.match(/(list_[A-Za-z0-9_-]+)/);
    if (!match) continue;
    const heading = a.querySelector('[data-test="listing-title"], h1, h2, h3, [id^="card-"]');
    const titleGuess = heading ? heading.textContent : a.textContent;
    addCandidate(match[1], titleGuess);
  }

  // 2) Fallback: if user ran on a /jobs/list_... page (no Explore cards on page),
  // grab the open job itself first, and skip trailing "Similar opportunities" noise if needed.
  if (seen.size === 0) {
    const pathMatch = (window.location.pathname || "").match(/(list_[A-Za-z0-9_-]+)/);
    if (pathMatch) {
      const h1 = document.querySelector("h1");
      addCandidate(pathMatch[1], h1 ? h1.textContent : "");
    }
    const directAnchors = Array.from(
      document.querySelectorAll('a[href*="/jobs/list_"], a[href*="listingId=list_"]')
    );
    for (const a of directAnchors) {
      const sec = a.closest("section, div");
      const secHeading = sec ? sec.querySelector("h2, h3") : null;
      if (secHeading && /similar opportunities/i.test(secHeading.textContent || "")) {
        continue;
      }
      const rawHref = a.getAttribute("href") || "";
      const match = rawHref.match(/(list_[A-Za-z0-9_-]+)/);
      if (!match) continue;
      const heading = a.querySelector('[data-test="listing-title"], h1, h2, h3, [id^="card-"]');
      addCandidate(match[1], heading ? heading.textContent : a.textContent);
    }
  }

  const activePageEl = document.querySelector('button[aria-current="page"]');
  const activePageText = activePageEl
    ? (activePageEl.getAttribute("title") || activePageEl.textContent || "")
    : "";
  const activeMatch = activePageText.match(/(\\d+)/);
  const queryPage = new URLSearchParams(window.location.search || "").get("page");
  const pageNumber = Number((activeMatch && activeMatch[1]) || queryPage || 1) || 1;

  const nextLink = document.querySelector('a[aria-label="Go to next page"]');
  const nextPageBtn = document.querySelector('button[title="Page ' + (pageNumber + 1) + '"]');
  const nextDisabled =
    !nextLink ||
    nextLink.getAttribute("aria-disabled") === "true" ||
    /pointer-events-none|disabled/i.test(nextLink.className || "");
  const hasNextPage = Boolean((nextLink && !nextDisabled) || nextPageBtn);

  const searchInput = document.querySelector('input[data-test="explore-search-input"]');
  const oneTimeTab = document.querySelector('button[data-test="explore-job-type-tab-one-time"]');
  const searchParams = new URLSearchParams(window.location.search || "");
  const filterActive = Boolean(
    (searchInput && "value" in searchInput && String(searchInput.value || "").trim()) ||
      (oneTimeTab && oneTimeTab.getAttribute("aria-selected") === "true") ||
      searchParams.get("q") ||
      searchParams.get("filter") ||
      searchParams.get("category") ||
      searchParams.get("domain")
  );

  const cards = Array.from(seen.values());
  return {
    pageNumber,
    hasNextPage,
    filterActive,
    firstCardId: cards[0] ? cards[0].listId : "",
    cards,
  };
}

async function advanceToNextExplorePageInTab(prevPageNumber, prevFirstCardId) {
  const nextLink = document.querySelector('a[aria-label="Go to next page"]');
  const nextDisabled =
    !nextLink ||
    nextLink.getAttribute("aria-disabled") === "true" ||
    /pointer-events-none|disabled/i.test(nextLink.className || "");
  const nextPageBtn = document.querySelector('button[title="Page ' + (prevPageNumber + 1) + '"]');

  const clickTarget = !nextDisabled && nextLink ? nextLink : nextPageBtn;
  if (!clickTarget) {
    return { advanced: false, reason: "no-next-button" };
  }

  try {
    clickTarget.scrollIntoView({ behavior: "instant", block: "center" });
  } catch {
    // ignore scroll errors
  }
  clickTarget.click();

  const start = Date.now();
  while (Date.now() - start < 10000) {
    await new Promise((r) => setTimeout(r, 300));
    const curPageEl = document.querySelector('button[aria-current="page"]');
    const curText = curPageEl
      ? (curPageEl.getAttribute("title") || curPageEl.textContent || "")
      : "";
    const curMatch = curText.match(/(\\d+)/);
    const curPageNum = Number((curMatch && curMatch[1]) || 0) || 0;

    const firstCard = document.querySelector('a[data-test="listing-card"][href*="list_"]');
    const firstHref = firstCard ? firstCard.getAttribute("href") || "" : "";
    const firstMatch = firstHref.match(/(list_[A-Za-z0-9_-]+)/);
    const newFirstId = firstMatch ? firstMatch[1] : "";

    if (
      newFirstId &&
      ((curPageNum && curPageNum !== prevPageNumber) ||
        (prevFirstCardId && newFirstId !== prevFirstCardId))
    ) {
      await new Promise((r) => setTimeout(r, 500));
      return { advanced: true, pageNumber: curPageNum || prevPageNumber + 1 };
    }
  }

  return { advanced: false, reason: "timeout" };
}

async function captureRenderedMercorJobInWorkerTab(expectedListId) {
  const start = Date.now();
  while (Date.now() - start < 6500) {
    const nextEl = document.querySelector("script#__NEXT_DATA__");
    let matchesListing = Boolean(nextEl);
    if (nextEl && expectedListId) {
      try {
        const parsed = JSON.parse(nextEl.textContent || "{}");
        const roleId = parsed && parsed.props && parsed.props.pageProps && parsed.props.pageProps.role && parsed.props.pageProps.role.listingId;
        if (roleId && roleId !== expectedListId) {
          matchesListing = false;
        }
      } catch {
        // ignore parse delay
      }
    }
    const refInput = document.querySelector('input[value*="t.mercor.com"]');
    const refVal =
      refInput && "value" in refInput ? String(refInput.value || "").trim() : "";
    if (matchesListing && refVal) {
      break;
    }
    await new Promise((r) => setTimeout(r, 250));
  }

  const metaEls = Array.from(
    document.querySelectorAll(
      'title, meta[name="description"], meta[property^="og:"], meta[name^="twitter:"], link[rel="canonical"]'
    )
  ).map((el) => el.outerHTML);

  const jsonScripts = Array.from(
    document.querySelectorAll(
      'script#__NEXT_DATA__, script[type="application/ld+json"]'
    )
  ).map((el) => el.outerHTML);

  const refInput = document.querySelector('input[value*="t.mercor.com"]');
  const ogUrlEl = document.querySelector('meta[property="og:url"]');
  const canonicalEl = document.querySelector('link[rel="canonical"]');

  const ogUrl = ogUrlEl ? ogUrlEl.getAttribute("content") || "" : "";
  const mercorShort =
    refInput && "value" in refInput ? String(refInput.value || "").trim() : "";

  const bestUrl =
    mercorShort ||
    (/referralCode=/i.test(ogUrl) ? ogUrl : "") ||
    window.location.href;

  const mainEl =
    document.querySelector('#listing-details, [data-test="listing-description-page"]') ||
    document.querySelector("article, main") ||
    document.body;
  const clone = mainEl ? mainEl.cloneNode(true) : null;
  if (clone && clone.querySelectorAll) {
    clone
      .querySelectorAll("script, style, noscript, iframe, svg")
      .forEach((node) => node.remove());
    clone.querySelectorAll("h2, h3").forEach((h) => {
      const t = (h.textContent || "").trim();
      if (/^(similar opportunities|one interview, real results)/i.test(t) && h.parentElement) {
        h.parentElement.remove();
      }
    });
  }

  const compactHtml =
    "<!DOCTYPE html><html><head>" +
    metaEls.join("") +
    "</head><body>" +
    (mercorShort
      ? '<input value="' + mercorShort.replace(/"/g, "&quot;") + '">'
      : "") +
    (clone ? clone.innerHTML : "") +
    jsonScripts.join("") +
    "</body></html>";

  return {
    url: bestUrl,
    mercorShort,
    canonicalUrl: canonicalEl ? canonicalEl.getAttribute("href") || "" : "",
    rawHtml: compactHtml,
  };
}

function normalizeTitleJs(t) {
  return String(t || "")
    .replace(/[\\u200B-\\u200D\\uFEFF]/g, "")
    .replace(/\\s*-\\s*Mercor Jobs$/i, "")
    .replace(/\\s+/g, " ")
    .trim()
    .toLowerCase();
}

async function ensureAdminTab(portalOrigin) {
  const existing = await chrome.tabs.query({
    url: [portalOrigin + "/admin*"],
  });
  let tab = existing && existing[0];
  if (!tab || !tab.id) {
    tab = await chrome.tabs.create({
      url: portalOrigin + "/admin",
      active: false,
    });
  }
  await waitForTabComplete(tab.id);
  return tab;
}

async function runBatchSync({
  portalOrigin,
  exploreTabId,
  isActive,
  autoScroll,
  autoPaginate,
  autoArchive,
}) {
  const current = await getState();
  if (current.running) return;

  await setState({
    running: true,
    stopRequested: false,
    currentPage: 1,
    pagesScanned: 0,
    totalFound: 0,
    queued: 0,
    processed: 0,
    created: 0,
    reopened: 0,
    archived: 0,
    skipped: 0,
    failed: 0,
    recentResults: [],
    currentTitle: "Checking Insiders247 existing jobs...",
    message: "Loading active & archived roles for smart matching...",
  });

  try {
    const adminTab = await ensureAdminTab(portalOrigin);

    const [{ result: preflight }] = await chrome.scripting.executeScript({
      target: { tabId: adminTab.id },
      func: async () => {
        try {
          const res = await fetch("/api/admin/import-mercor-batch", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ mode: "preflight" }),
          });
          if (!res.ok) {
            return { ok: false, status: res.status };
          }
          return await res.json();
        } catch {
          return { ok: false, status: 500 };
        }
      },
    });

    if (!preflight || !preflight.ok) {
      await chrome.tabs.update(adminTab.id, { active: true });
      await setState({
        running: false,
        currentTitle: "",
        message:
          "Please sign in to Insiders247 Admin on " +
          portalOrigin +
          "/admin first, then click Sync again.",
      });
      return;
    }

    const storedMeta = await chrome.storage.local.get(["autoArchivedIds"]);
    const autoArchivedSet = new Set(
      Array.isArray(storedMeta && storedMeta.autoArchivedIds)
        ? storedMeta.autoArchivedIds
        : []
    );

    const existingListSet = new Set(preflight.existingListIds || []);
    const existingUrlSet = new Set(preflight.existingUrls || []);
    const existingTitleSet = new Set(preflight.existingTitles || []);
    const inactiveListSet = new Set(preflight.inactiveListIds || []);

    const allSeenListIds = new Set();
    let startedOnPage = null;
    let lastHasNextPage = false;
    let anyFilterActive = false;
    let stoppedEarly = false;

    let totalFoundAll = 0;
    let totalQueuedAll = 0;
    let totalProcessedAll = 0;
    let createdCount = 0;
    let reopenedCount = 0;
    let archivedCount = 0;
    let skippedCount = 0;
    let failedCount = 0;
    let pagesScanned = 0;
    const recentResults = [];
    const MAX_EXPLORE_PAGES = 40;

    for (let pageLoop = 0; pageLoop < MAX_EXPLORE_PAGES; pageLoop += 1) {
      const stopCheck = await getState();
      if (stopCheck.stopRequested) {
        stoppedEarly = true;
        break;
      }

      await setState({
        currentTitle: "Scanning Explore page...",
        message: autoScroll
          ? "Scrolling Explore and matching against Insiders247..."
          : "Scanning Explore roles and matching against Insiders247...",
      });

      const [{ result: scanResult }] = await chrome.scripting.executeScript({
        target: { tabId: exploreTabId },
        args: [Boolean(autoScroll)],
        func: scanExploreCardsInTab,
      });

      const allCards =
        scanResult && Array.isArray(scanResult.cards) ? scanResult.cards : [];
      const pageNumber =
        (scanResult && scanResult.pageNumber) || pageLoop + 1;
      const hasNextPage = Boolean(scanResult && scanResult.hasNextPage);
      const firstCardId = (scanResult && scanResult.firstCardId) || "";
      if (startedOnPage === null) startedOnPage = pageNumber;
      lastHasNextPage = hasNextPage;
      if (scanResult && scanResult.filterActive) {
        anyFilterActive = true;
      }

      if (allCards.length === 0) {
        if (pageLoop === 0) {
          await setState({
            running: false,
            currentTitle: "",
            message:
              "No Mercor job links found on this tab. Open https://work.mercor.com/explore first.",
          });
          return;
        }
        break;
      }

      pagesScanned += 1;
      totalFoundAll += allCards.length;

      const pageQueue = [];
      const reopenQueue = [];
      let pageSkipped = 0;

      for (const card of allCards) {
        allSeenListIds.add(card.listId);
        const canonical = "https://work.mercor.com/jobs/" + card.listId;
        const normTitle = normalizeTitleJs(card.title);

        if (existingListSet.has(card.listId)) {
          pageSkipped += 1;
          skippedCount += 1;
          recentResults.push({
            listId: card.listId,
            title: card.title,
            status: "duplicate",
            referralUrl: "Page " + pageNumber + " • Live in Insiders247",
          });
        } else if (inactiveListSet.has(card.listId)) {
          inactiveListSet.delete(card.listId);
          if (isActive || autoArchivedSet.has(card.listId)) {
            reopenQueue.push(card);
            existingListSet.add(card.listId);
            if (normTitle) existingTitleSet.add(normTitle);
          } else {
            pageSkipped += 1;
            skippedCount += 1;
            recentResults.push({
              listId: card.listId,
              title: card.title,
              status: "duplicate",
              referralUrl: "Page " + pageNumber + " • Waiting in Drafts",
            });
          }
        } else if (
          existingUrlSet.has(canonical) ||
          (normTitle && existingTitleSet.has(normTitle))
        ) {
          pageSkipped += 1;
          skippedCount += 1;
          recentResults.push({
            listId: card.listId,
            title: card.title,
            status: "duplicate",
            referralUrl: "Page " + pageNumber + " • Already in Insiders247",
          });
        } else {
          pageQueue.push(card);
          existingListSet.add(card.listId);
          if (normTitle) existingTitleSet.add(normTitle);
        }
      }

      totalQueuedAll += pageQueue.length + reopenQueue.length;

      await setState({
        currentPage: pageNumber,
        pagesScanned,
        totalFound: totalFoundAll,
        queued: totalQueuedAll,
        skipped: skippedCount,
        recentResults: recentResults.slice(-30),
        currentTitle:
          (reopenQueue[0] && reopenQueue[0].title) ||
          (pageQueue[0] && pageQueue[0].title) ||
          "",
        message:
          pageQueue.length === 0 && reopenQueue.length === 0
            ? "Page " +
              pageNumber +
              ": all " +
              allCards.length +
              " role(s) already active." +
              (autoPaginate && hasNextPage ? " Moving to Page " + (pageNumber + 1) + "..." : "")
            : "Page " +
              pageNumber +
              ": " +
              pageQueue.length +
              " new, " +
              reopenQueue.length +
              " returning, " +
              pageSkipped +
              " active skipped...",
      });

      // Auto-reopen returning Mercor roles cleanly without opening worker tabs
      for (const rItem of reopenQueue) {
        const stopNow = await getState();
        if (stopNow.stopRequested) {
          stoppedEarly = true;
          break;
        }
        const [{ result: reopenRes }] = await chrome.scripting.executeScript({
          target: { tabId: adminTab.id },
          args: [rItem.listId],
          func: async (listId) => {
            try {
              const res = await fetch("/api/admin/import-mercor-batch", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ mode: "reopen", listId }),
              });
              const data = await res.json();
              if (res.ok && data.job) {
                window.dispatchEvent(
                  new CustomEvent("insiders247:batch-imported", {
                    detail: data.job,
                  })
                );
              }
              return { httpOk: res.ok, ...data };
            } catch {
              return { httpOk: false, status: "error" };
            }
          },
        });

        totalProcessedAll += 1;
        if (reopenRes && reopenRes.status === "reopened") {
          reopenedCount += 1;
          autoArchivedSet.delete(rItem.listId);
          recentResults.push({
            listId: rItem.listId,
            title: (reopenRes.job && reopenRes.job.title) || rItem.title,
            status: "reopened",
            referralUrl:
              (reopenRes.job && reopenRes.job.referralUrl) || "Turned ON again",
          });
        } else {
          skippedCount += 1;
        }

        await setState({
          processed: totalProcessedAll,
          reopened: reopenedCount,
          skipped: skippedCount,
          recentResults: recentResults.slice(-30),
        });
      }

      if (stoppedEarly) break;

      for (let i = 0; i < pageQueue.length; i += 1) {
        const stateNow = await getState();
        if (stateNow.stopRequested) {
          stoppedEarly = true;
          break;
        }

        const item = pageQueue[i];
        await setState({
          currentPage: pageNumber,
          currentTitle: "[Page " + pageNumber + "] " + (item.title || item.listId),
        });

        let workerTab = null;
        try {
          workerTab = await chrome.tabs.create({
            url: item.url,
            active: false,
          });
          await waitForTabComplete(workerTab.id, 13000);

          const [{ result: snapshot }] = await chrome.scripting.executeScript({
            target: { tabId: workerTab.id },
            args: [item.listId],
            func: captureRenderedMercorJobInWorkerTab,
          });

          if (!snapshot || !snapshot.rawHtml) {
            failedCount += 1;
            recentResults.push({
              listId: item.listId,
              title: item.title,
              status: "failed",
              referralUrl: "Page " + pageNumber + " • Could not read Mercor job tab",
            });
          } else {
            const [{ result: importRes }] = await chrome.scripting.executeScript({
              target: { tabId: adminTab.id },
              args: [
                {
                  url: snapshot.url,
                  rawHtml: snapshot.rawHtml,
                  isActive: Boolean(isActive),
                },
              ],
              func: async (payload) => {
                try {
                  const res = await fetch("/api/admin/import-mercor-batch", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ mode: "import", ...payload }),
                  });
                  const data = await res.json();
                  if (res.ok && data.status === "created" && data.job) {
                    window.dispatchEvent(
                      new CustomEvent("insiders247:batch-imported", {
                        detail: data.job,
                      })
                    );
                  }
                  return { httpOk: res.ok, ...data };
                } catch {
                  return { httpOk: false, status: "error" };
                }
              },
            });

            if (importRes && importRes.status === "created") {
              createdCount += 1;
              recentResults.push({
                listId: item.listId,
                title: (importRes.job && importRes.job.title) || item.title,
                status: "created",
                referralUrl:
                  (importRes.job && importRes.job.referralUrl) || snapshot.url,
              });
            } else if (importRes && importRes.status === "duplicate") {
              skippedCount += 1;
              recentResults.push({
                listId: item.listId,
                title: item.title,
                status: "duplicate",
                referralUrl: "Page " + pageNumber + " • Duplicate blocked",
              });
            } else {
              failedCount += 1;
              recentResults.push({
                listId: item.listId,
                title: item.title,
                status: "failed",
                referralUrl:
                  (importRes && importRes.error) || "Missing exact referral link",
              });
            }
          }
        } catch {
          failedCount += 1;
        } finally {
          if (workerTab && workerTab.id) {
            try {
              await chrome.tabs.remove(workerTab.id);
            } catch {
              // tab already closed
            }
          }
        }

        totalProcessedAll += 1;
        await setState({
          processed: totalProcessedAll,
          created: createdCount,
          reopened: reopenedCount,
          skipped: skippedCount,
          failed: failedCount,
          recentResults: recentResults.slice(-30),
        });

        await sleep(500);
      }

      const postPageStop = await getState();
      if (postPageStop.stopRequested || stoppedEarly) {
        stoppedEarly = true;
        break;
      }

      if (!autoPaginate || !hasNextPage) {
        break;
      }

      await setState({
        currentTitle: "Opening Explore Page " + (pageNumber + 1) + "...",
        message:
          "Page " +
          pageNumber +
          " completed (" +
          createdCount +
          " new, " +
          reopenedCount +
          " reopened). Advancing to Page " +
          (pageNumber + 1) +
          "...",
      });

      const [{ result: advRes }] = await chrome.scripting.executeScript({
        target: { tabId: exploreTabId },
        args: [pageNumber, firstCardId],
        func: advanceToNextExplorePageInTab,
      });

      if (!advRes || !advRes.advanced) {
        break;
      }

      await sleep(500);
    }

    // End-of-sweep Soft Archive reconciliation (ONLY when full unfiltered Page 1 -> End sweep succeeded)
    let archiveNote = "";
    if (autoArchive) {
      const fullSweepVerified = Boolean(
        !stoppedEarly &&
          startedOnPage === 1 &&
          autoPaginate &&
          !lastHasNextPage &&
          !anyFilterActive &&
          pagesScanned >= 1 &&
          allSeenListIds.size >= 5
      );

      if (fullSweepVerified) {
        await setState({
          currentTitle: "Reconciling closed Mercor roles...",
          message: "Checking for active Mercor roles no longer listed on Explore...",
        });

        const [{ result: recRes }] = await chrome.scripting.executeScript({
          target: { tabId: adminTab.id },
          args: [
            {
              seenListIds: Array.from(allSeenListIds),
              fullSweepVerified: true,
              startedOnPage: 1,
              pagesScanned,
              hasNextPage: false,
              filterActive: false,
            },
          ],
          func: async (payload) => {
            try {
              const res = await fetch("/api/admin/import-mercor-batch", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ mode: "reconcile", ...payload }),
              });
              const data = await res.json();
              if (res.ok && !data.skippedReconcile && Array.isArray(data.archivedJobs) && data.archivedJobs.length > 0) {
                window.dispatchEvent(
                  new CustomEvent("insiders247:batch-archived", {
                    detail: { ids: data.archivedJobs.map((j) => j.id) },
                  })
                );
              }
              return data;
            } catch {
              return { skippedReconcile: true, reason: "Network error during reconcile." };
            }
          },
        });

        if (recRes && !recRes.skippedReconcile) {
          archivedCount = Number(recRes.archivedCount || 0);
          if (Array.isArray(recRes.archivedJobs)) {
            for (const aj of recRes.archivedJobs) {
              if (aj.listId) autoArchivedSet.add(aj.listId);
              recentResults.push({
                listId: aj.listId || aj.externalId || aj.id,
                title: aj.title,
                status: "archived",
                referralUrl: "Closed on Mercor • Soft-archived OFF",
              });
            }
          }
          if (archivedCount > 0) {
            archiveNote = ", soft-archived " + archivedCount + " closed";
          }
        } else if (recRes && recRes.reason) {
          archiveNote = " (" + recRes.reason + ")";
        }
      } else {
        archiveNote = stoppedEarly
          ? " (Stopped early — archive skipped for safety)"
          : startedOnPage !== 1
            ? " (Started on Page " + startedOnPage + " — archive requires Page 1 start)"
            : anyFilterActive
              ? " (Search/tab filter active — archive skipped for safety)"
              : !autoPaginate
                ? " (Single-page scan — archive skipped for safety)"
                : "";
      }
    }

    await chrome.storage.local.set({
      autoArchivedIds: Array.from(autoArchivedSet),
    });

    await setState({
      running: false,
      currentTitle: "",
      archived: archivedCount,
      reopened: reopenedCount,
      recentResults: recentResults.slice(-30),
      message:
        (stoppedEarly ? "Stopped after " : "Completed ") +
        pagesScanned +
        " Explore page(s): " +
        createdCount +
        " new, " +
        reopenedCount +
        " reopened, " +
        skippedCount +
        " active skipped" +
        archiveNote +
        (failedCount > 0 ? ", " + failedCount + " failed." : "."),
    });
  } catch (err) {
    await setState({
      running: false,
      currentTitle: "",
      message: err && err.message ? err.message : "Mercor sync failed.",
    });
  }
}

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (!msg || typeof msg !== "object") return false;
  if (msg.type === "START_MERCOR_SYNC") {
    void runBatchSync(msg.payload);
    sendResponse({ ok: true });
    return true;
  }
  if (msg.type === "STOP_MERCOR_SYNC") {
    void setState({ stopRequested: true, message: "Stopping after current role..." });
    sendResponse({ ok: true });
    return true;
  }
  return false;
});
`;

  const popupHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Insiders247 Mercor Bulk Sync (Beta)</title>
  <style>
    * { box-sizing: border-box; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; }
    body { width: 350px; margin: 0; padding: 14px; background: #f8fafc; color: #0f172a; }
    .header { display: flex; align-items: center; gap: 10px; margin-bottom: 12px; }
    .badge { width: 34px; height: 34px; border-radius: 9px; background: linear-gradient(135deg, #4f46e5, #7c3aed); color: #fff; font-weight: 800; font-size: 12px; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
    h1 { font-size: 14px; margin: 0; font-weight: 700; display: flex; align-items: center; gap: 6px; }
    .beta { font-size: 10px; font-weight: 700; background: #eef2ff; color: #4f46e5; border: 1px solid #c7d2fe; border-radius: 999px; padding: 1px 6px; }
    p.sub { font-size: 11px; margin: 2px 0 0; color: #475569; }
    label.lbl { display: block; font-size: 11px; font-weight: 600; color: #334155; margin: 10px 0 4px; }
    input[type="url"], select { width: 100%; padding: 8px 10px; border: 1px solid #cbd5e1; border-radius: 8px; font-size: 12px; background: #fff; color: #0f172a; }
    input[type="url"]:focus, select:focus { outline: none; border-color: #4f46e5; }
    .check { display: flex; align-items: center; gap: 7px; font-size: 11px; color: #334155; margin-top: 8px; cursor: pointer; }
    button { width: 100%; border: 0; border-radius: 999px; padding: 10px 14px; font-size: 12px; font-weight: 600; cursor: pointer; transition: opacity .15s; }
    .btn-primary { margin-top: 12px; background: linear-gradient(135deg, #4f46e5, #7c3aed); color: #fff; }
    .btn-stop { margin-top: 8px; background: #dc2626; color: #fff; }
    .btn-secondary { margin-top: 8px; background: #fff; color: #4f46e5; border: 1px solid #c7d2fe; }
    button:disabled { opacity: 0.55; cursor: not-allowed; }
    .card { margin-top: 12px; background: #fff; border: 1px solid #e2e8f0; border-radius: 10px; padding: 10px; font-size: 11px; }
    .grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 5px; margin-bottom: 6px; text-align: center; }
    .stat { background: #f8fafc; border-radius: 6px; padding: 5px 3px; }
    .stat strong { display: block; font-size: 13px; color: #0f172a; }
    .stat span { font-size: 9px; color: #64748b; }
    .stat.new strong { color: #059669; }
    .stat.reopen strong { color: #4f46e5; }
    .stat.arch strong { color: #dc2626; }
    .msg { color: #334155; line-height: 1.4; }
    .cur { margin-top: 4px; color: #4f46e5; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .log { margin-top: 8px; max-height: 150px; overflow-y: auto; border-top: 1px solid #e2e8f0; padding-top: 6px; display: flex; flex-direction: column; gap: 4px; }
    .log-row { font-size: 10px; padding: 4px 6px; border-radius: 6px; background: #f8fafc; border: 1px solid #e2e8f0; }
    .log-row.created { background: #ecfdf5; border-color: #a7f3d0; }
    .log-row.reopened { background: #eef2ff; border-color: #c7d2fe; }
    .log-row.archived { background: #fef2f2; border-color: #fecaca; }
    .log-row.duplicate { background: #fffbeb; border-color: #fde68a; }
    .log-row.failed { background: #fef2f2; border-color: #fecaca; }
    .log-title { font-weight: 700; color: #0f172a; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .log-url { font-family: monospace; color: #475569; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  </style>
</head>
<body>
  <div class="header">
    <div class="badge">247</div>
    <div>
      <h1>Mercor Bulk Sync <span class="beta">v0.9.4 BETA</span></h1>
      <p class="sub">Full Explore sync, auto-reopen &amp; soft-archive</p>
    </div>
  </div>

  <label class="lbl" for="portalUrl">Insiders247 Portal URL</label>
  <input id="portalUrl" type="url" placeholder="https://insiders247.com" />

  <label class="lbl" for="publishMode">Import Status</label>
  <select id="publishMode">
    <option value="draft">Save as Drafts (OFF — Review in Manage Jobs)</option>
    <option value="active">Publish Active Immediately (ON)</option>
  </select>

  <label class="check">
    <input id="autoScroll" type="checkbox" checked />
    <span>Auto-scroll each Explore page to load all visible roles</span>
  </label>

  <label class="check">
    <input id="autoPaginate" type="checkbox" checked />
    <span>Auto-advance across pages (Page 1 &rarr; Page 2 &rarr; Page 3...)</span>
  </label>

  <label class="check">
    <input id="autoArchive" type="checkbox" checked />
    <span>Soft-archive closed roles (OFF) after full P1&rarr;End sweep + auto-reopen returning ones</span>
  </label>

  <button id="syncAllBtn" class="btn-primary" type="button">Sync All Unpublished Mercor Jobs</button>
  <button id="stopBtn" class="btn-stop" type="button" style="display:none;">Stop Sync</button>
  <button id="clipSingleBtn" class="btn-secondary" type="button">Clip Current Single Job Tab</button>

  <div id="statusCard" class="card" style="display:none;">
    <div class="grid">
      <div class="stat new"><strong id="createdVal">0</strong><span>Added</span></div>
      <div class="stat reopen"><strong id="reopenedVal">0</strong><span>Reopened</span></div>
      <div class="stat arch"><strong id="archivedVal">0</strong><span>Archived</span></div>
      <div class="stat"><strong id="progressVal">0/0</strong><span>Queue</span></div>
    </div>
    <div id="msgVal" class="msg"></div>
    <div id="curVal" class="cur"></div>
    <div id="logList" class="log" style="display:none;"></div>
  </div>

  <script src="popup.js"></script>
</body>
</html>`;

  const popupJs = `const portalInput = document.getElementById("portalUrl");
const publishSelect = document.getElementById("publishMode");
const autoScrollCheck = document.getElementById("autoScroll");
const autoPaginateCheck = document.getElementById("autoPaginate");
const autoArchiveCheck = document.getElementById("autoArchive");
const syncAllBtn = document.getElementById("syncAllBtn");
const stopBtn = document.getElementById("stopBtn");
const clipSingleBtn = document.getElementById("clipSingleBtn");

const statusCard = document.getElementById("statusCard");
const createdVal = document.getElementById("createdVal");
const reopenedVal = document.getElementById("reopenedVal");
const archivedVal = document.getElementById("archivedVal");
const progressVal = document.getElementById("progressVal");
const msgVal = document.getElementById("msgVal");
const curVal = document.getElementById("curVal");
const logList = document.getElementById("logList");

function renderState(state) {
  if (!state) return;
  const hasActivity = state.running || state.message || state.totalFound > 0;
  statusCard.style.display = hasActivity ? "block" : "none";
  createdVal.textContent = String(state.created || 0);
  reopenedVal.textContent = String(state.reopened || 0);
  archivedVal.textContent = String(state.archived || 0);
  progressVal.textContent =
    (state.processed || 0) +
    "/" +
    (state.queued || 0) +
    (state.currentPage ? " (P" + state.currentPage + ")" : "");
  msgVal.textContent = state.message || "";
  curVal.textContent = state.currentTitle ? "Processing: " + state.currentTitle : "";
  syncAllBtn.disabled = Boolean(state.running);
  clipSingleBtn.disabled = Boolean(state.running);
  stopBtn.style.display = state.running ? "block" : "none";

  const results = Array.isArray(state.recentResults) ? state.recentResults : [];
  if (results.length > 0) {
    logList.style.display = "flex";
    logList.replaceChildren();
    for (const r of results.slice().reverse()) {
      const row = document.createElement("div");
      row.className = "log-row " + (r.status || "");
      const titleEl = document.createElement("div");
      titleEl.className = "log-title";
      const badge =
        r.status === "created"
          ? "ADDED"
          : r.status === "updated"
            ? "UPGRADED"
            : r.status === "reopened"
              ? "REOPENED"
              : r.status === "archived"
                ? "ARCHIVED OFF"
                : r.status === "duplicate"
                  ? "SKIPPED"
                  : "FAILED";
      titleEl.textContent = "[" + badge + "] " + (r.title || r.listId || "Role");
      const urlEl = document.createElement("div");
      urlEl.className = "log-url";
      urlEl.textContent = r.referralUrl || "";
      row.appendChild(titleEl);
      row.appendChild(urlEl);
      logList.appendChild(row);
    }
  } else {
    logList.style.display = "none";
  }
}

async function init() {
  let fallbackUrl = "https://insiders247.com";
  try {
    const res = await fetch(chrome.runtime.getURL("config.json"));
    const cfg = await res.json();
    if (cfg && cfg.defaultPortalUrl) fallbackUrl = cfg.defaultPortalUrl;
  } catch {
    // ignore
  }

  chrome.storage.local.get(
    ["portalUrl", "publishMode", "autoScroll", "autoPaginate", "autoArchive", "mercorBetaState"],
    (stored) => {
      portalInput.value = (stored && stored.portalUrl) || fallbackUrl;
      if (stored && stored.publishMode) publishSelect.value = stored.publishMode;
      if (stored && typeof stored.autoScroll === "boolean") {
        autoScrollCheck.checked = stored.autoScroll;
      }
      if (stored && typeof stored.autoPaginate === "boolean") {
        autoPaginateCheck.checked = stored.autoPaginate;
      }
      if (stored && typeof stored.autoArchive === "boolean") {
        autoArchiveCheck.checked = stored.autoArchive;
      }
      if (stored && stored.mercorBetaState) {
        renderState(stored.mercorBetaState);
      }
    }
  );
}

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && changes.mercorBetaState) {
    renderState(changes.mercorBetaState.newValue);
  }
});

function validatePortalOrigin() {
  const raw = (portalInput.value || "").trim().replace(/\\/+$/, "");
  const parsed = new URL(raw);
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error("Invalid URL");
  }
  return parsed.origin;
}

syncAllBtn.addEventListener("click", async () => {
  let portalOrigin = "";
  try {
    portalOrigin = validatePortalOrigin();
  } catch {
    renderState({ running: false, message: "Enter a valid http:// or https:// portal URL." });
    return;
  }

  const isActive = publishSelect.value === "active";
  const autoScroll = Boolean(autoScrollCheck.checked);
  const autoPaginate = Boolean(autoPaginateCheck.checked);
  const autoArchive = Boolean(autoArchiveCheck.checked);
  await chrome.storage.local.set({
    portalUrl: portalOrigin,
    publishMode: publishSelect.value,
    autoScroll,
    autoPaginate,
    autoArchive,
  });

  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab || !tab.id || !/work\\.mercor\\.com/i.test(tab.url || "")) {
    renderState({
      running: false,
      message: "Open https://work.mercor.com/explore in this tab first.",
    });
    return;
  }

  chrome.runtime.sendMessage({
    type: "START_MERCOR_SYNC",
    payload: {
      portalOrigin,
      exploreTabId: tab.id,
      isActive,
      autoScroll,
      autoPaginate,
      autoArchive,
    },
  });
});

stopBtn.addEventListener("click", () => {
  chrome.runtime.sendMessage({ type: "STOP_MERCOR_SYNC" });
});

clipSingleBtn.addEventListener("click", async () => {
  let portalOrigin = "";
  try {
    portalOrigin = validatePortalOrigin();
  } catch {
    renderState({ running: false, message: "Enter a valid http:// or https:// portal URL." });
    return;
  }
  await chrome.storage.local.set({ portalUrl: portalOrigin });
  const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!activeTab || !activeTab.id || !/^https?:\\/\\//i.test(activeTab.url || "")) {
    renderState({ running: false, message: "Open a job page first." });
    return;
  }

  const [{ result: snapshot }] = await chrome.scripting.executeScript({
    target: { tabId: activeTab.id },
    func: () => {
      const metaEls = Array.from(
        document.querySelectorAll('title, meta[name="description"], meta[property^="og:"], link[rel="canonical"]')
      ).map((e) => e.outerHTML);
      const searchParams = new URLSearchParams(window.location.search || "");
      const queryListingId = searchParams.get("listingId") || "";
      const jsonScripts = Array.from(
        document.querySelectorAll('script#__NEXT_DATA__, script[type="application/ld+json"]')
      )
        .filter((e) => {
          if (e.id !== "__NEXT_DATA__" || !queryListingId) return true;
          try {
            const p = JSON.parse(e.textContent || "{}");
            const roleId = p && p.props && p.props.pageProps && p.props.pageProps.role && p.props.pageProps.role.listingId;
            return !roleId || roleId === queryListingId;
          } catch {
            return true;
          }
        })
        .map((e) => e.outerHTML);
      const refInput = document.querySelector('[data-test="listing-description-page"] input[value*="t.mercor.com"], input[value*="t.mercor.com"]');
      const mercorShort = refInput && "value" in refInput ? String(refInput.value || "").trim() : "";
      const ogUrlEl = document.querySelector('meta[property="og:url"]');
      const ogUrl = ogUrlEl ? ogUrlEl.getAttribute("content") || "" : "";
      const bestUrl = mercorShort || (/referralCode=/i.test(ogUrl) ? ogUrl : "") || window.location.href;
      const mainEl = document.querySelector('#listing-details, [data-test="listing-description-page"]') || document.querySelector("article, main") || document.body;
      const clone = mainEl ? mainEl.cloneNode(true) : null;
      if (clone && clone.querySelectorAll) {
        clone.querySelectorAll("script, style, noscript, iframe, svg").forEach((n) => n.remove());
        clone.querySelectorAll("h2, h3").forEach((h) => {
          const t = (h.textContent || "").trim();
          if (/^(similar opportunities|one interview, real results)/i.test(t) && h.parentElement) {
            h.parentElement.remove();
          }
        });
      }
      return {
        url: bestUrl,
        rawHtml: "<!DOCTYPE html><html><head>" + metaEls.join("") + "</head><body>" +
          (mercorShort ? '<input value="' + mercorShort.replace(/"/g, "&quot;") + '">' : "") +
          (clone ? clone.innerHTML : "") + jsonScripts.join("") + "</body></html>",
        clippedAt: Date.now(),
      };
    },
  });

  if (!snapshot || !snapshot.rawHtml) return;
  const existingTabs = await chrome.tabs.query({ url: [portalOrigin + "/admin*"] });
  let targetTab = existingTabs && existingTabs[0];
  if (targetTab && targetTab.id) {
    await chrome.tabs.update(targetTab.id, { active: true });
    await chrome.windows.update(targetTab.windowId, { focused: true });
  } else {
    targetTab = await chrome.tabs.create({ url: portalOrigin + "/admin", active: true });
  }
  await new Promise((r) => setTimeout(r, 900));
  await chrome.scripting.executeScript({
    target: { tabId: targetTab.id },
    args: [snapshot],
    func: (payload) => {
      localStorage.setItem("insiders247_clip_payload", JSON.stringify(payload));
      window.dispatchEvent(new CustomEvent("insiders247:clip", { detail: payload }));
    },
  });
  window.close();
});

init();
`;

  const readmeTxt = `Insiders247 Mercor Bulk Sync (BETA v0.9.4)
=========================================

Install in Chrome:
1. Unzip this folder (e.g. Documents\\insiders247-mercor-beta).
2. Go to chrome://extensions -> enable "Developer mode" -> Click "Load unpacked".
3. Select the unzipped folder.

How Full Sync + Soft-Archive + Auto-Reopen Works:
1. Sign in to your Insiders247 Admin tab (/admin).
2. Open https://work.mercor.com/explore (Page 1, Project-based, no search filters).
3. Click Insiders247 Beta -> choose Drafts or Active -> click "Sync All Unpublished Mercor Jobs".
4. It skips already-active roles, auto-reopens any previously archived roles that came back live, imports new roles with exact t.mercor.com links, advances Page 1 -> 2 -> 3..., and at the end of a verified full sweep soft-archives (turns OFF) any expired Mercor roles no longer listed!
`;

  return buildZipArchive([
    { name: "manifest.json", content: manifestJson },
    { name: "config.json", content: configJson },
    { name: "background.js", content: backgroundJs },
    { name: "popup.html", content: popupHtml },
    { name: "popup.js", content: popupJs },
    { name: "icon128.png", content: generateClipperIconPng(128, [124, 58, 237]) },
    { name: "README.txt", content: readmeTxt },
  ]);
}

export function buildMicro1ExtensionZip(defaultPortalUrl: string): Buffer {
  const cleanDefaultOrigin = defaultPortalUrl.replace(/\/+$/, "");

  const manifestJson = JSON.stringify(
    {
      manifest_version: 3,
      name: "Insiders247 micro1 Opportunities Sync",
      version: "1.1.0",
      description:
        "Infinite-scroll scraper for refer.micro1.ai/opportunities — captures each role's referral modal URL, opens the full job page in a background tab for complete metadata, and skips duplicates.",
      icons: {
        "128": "icon128.png",
      },
      background: {
        service_worker: "background.js",
      },
      action: {
        default_popup: "popup.html",
        default_title: "Insiders247 micro1 Sync",
      },
      permissions: ["activeTab", "scripting", "storage", "tabs"],
      host_permissions: [
        "https://*/*",
        "http://localhost/*",
        "http://127.0.0.1/*",
      ],
    },
    null,
    2
  );

  const configJson = JSON.stringify(
    {
      defaultPortalUrl: cleanDefaultOrigin,
    },
    null,
    2
  );

  const backgroundJs = `const STATE_KEY = "micro1SyncState";

const DEFAULT_STATE = {
  running: false,
  stopRequested: false,
  scrollRounds: 0,
  totalFound: 0,
  queued: 0,
  processed: 0,
  created: 0,
  reopened: 0,
  archived: 0,
  skipped: 0,
  failed: 0,
  currentTitle: "",
  message: "",
  recentResults: [],
};

async function setState(patch) {
  const cur = await getState();
  const next = { ...cur, ...patch };
  await chrome.storage.local.set({ [STATE_KEY]: next });
  return next;
}

async function getState() {
  const res = await chrome.storage.local.get([STATE_KEY]);
  return { ...DEFAULT_STATE, ...(res && res[STATE_KEY] ? res[STATE_KEY] : {}) };
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

function normalizeTitleClient(t) {
  return String(t || "")
    .replace(/[\\u200B-\\u200D\\uFEFF]/g, "")
    .replace(/\\s+/g, " ")
    .trim()
    .toLowerCase();
}

function waitForTabComplete(tabId, timeoutMs = 12000) {
  return new Promise((resolve) => {
    chrome.tabs.get(tabId, (tab) => {
      if (!tab || tab.status === "complete") {
        resolve();
        return;
      }
      const listener = (updatedId, info) => {
        if (updatedId === tabId && info.status === "complete") {
          chrome.tabs.onUpdated.removeListener(listener);
          resolve();
        }
      };
      chrome.tabs.onUpdated.addListener(listener);
      setTimeout(() => {
        chrome.tabs.onUpdated.removeListener(listener);
        resolve();
      }, timeoutMs);
    });
  });
}

function extractMicro1UuidClient(str) {
  const m = String(str || "").match(/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/i);
  return m ? m[1].toLowerCase() : "";
}

async function scrollStepAndCountCardsInTab() {
  window.scrollTo({
    top: Math.max(document.body.scrollHeight, document.documentElement.scrollHeight),
    behavior: "instant",
  });
  await new Promise((r) => setTimeout(r, 1400));
  return document.querySelectorAll('[data-testid="job-card"]').length;
}

function readAllMicro1CardsInTab() {
  window.scrollTo({ top: 0, behavior: "instant" });
  const cards = Array.from(document.querySelectorAll('[data-testid="job-card"]'));
  const items = [];

  for (let idx = 0; idx < cards.length; idx += 1) {
    const card = cards[idx];
    const h2 = card.querySelector("h2, h3");
    const title = h2 ? h2.textContent.replace(/\\s+/g, " ").trim() : "";
    if (!title) continue;

    const fullText = card.innerText || card.textContent || "";
    const payMatch = fullText.match(/Pay:\\s*([^\\n\\r]+)/i);
    const pay = payMatch ? payMatch[1].replace(/Refer\\s+and\\s+earn.*$/i, "").trim() : "";

    const openMatch = fullText.match(/(\\d+\\s+Openings?)/i);
    const openings = openMatch ? openMatch[1].trim() : "";

    const postedMatch = fullText.match(/(Posted\\s+[^\\n\\r]+?)(?:New|High|$)/i);
    const postedText = postedMatch ? postedMatch[1].trim() : "";

    const referBtn = Array.from(card.querySelectorAll("button")).find((b) =>
      /refer\\s+and\\s+earn/i.test(b.textContent || "")
    );
    const referReward = referBtn ? referBtn.textContent.replace(/\\s+/g, " ").trim() : "";

    const skills = [];
    const skillDivs = Array.from(card.querySelectorAll("div")).filter((d) => {
      if (d.children.length > 0 && !d.querySelector("button")) return false;
      const t = (d.textContent || "").replace(/\\s+/g, " ").trim();
      if (!t || t.length > 65 || /^\\+\\d+$/.test(t)) return false;
      const cls = d.className || "";
      return /border/i.test(cls) && /rounded/i.test(cls);
    });
    for (const el of skillDivs) {
      const txt = (el.textContent || "").replace(/\\s+/g, " ").trim();
      if (txt && !skills.includes(txt)) skills.push(txt);
    }

    items.push({
      cardIndex: idx,
      title,
      pay,
      openings,
      postedText,
      referReward,
      skills,
    });
  }

  const searchInput = document.querySelector('input[type="search"], input[placeholder*="search" i]');
  const filterActive = Boolean(
    searchInput && "value" in searchInput && String(searchInput.value || "").trim()
  );

  return { items, filterActive };
}

async function clickCardAndCaptureReferralLinkInTab(cardIndex) {
  function findModalUrl() {
    // Check inputs inside modal / Share your referral link dialog
    const inputs = Array.from(document.querySelectorAll('input, textarea'));
    for (const inp of inputs) {
      const v = String(inp.value || "").trim();
      if (/https?:\\/\\/[^\\s]*micro1\\.ai\\/post\\/[0-9a-f-]{12,}/i.test(v)) {
        return v;
      }
    }
    const dialogs = Array.from(
      document.querySelectorAll('[role="dialog"], [aria-modal="true"], div')
    ).filter((el) => /Share your referral link/i.test(el.textContent || ""));
    for (const dlg of dialogs) {
      const txt = dlg.textContent || "";
      const m = txt.match(/https?:\\/\\/[^\\s"'<>]*micro1\\.ai\\/post\\/[0-9a-f-]+[^\\s"'<>]*/i);
      if (m && m[0]) return m[0];
    }
    return "";
  }

  function closeModal() {
    const dlg = Array.from(
      document.querySelectorAll('[role="dialog"], [aria-modal="true"]')
    ).pop();
    const scope =
      dlg ||
      Array.from(document.querySelectorAll("div")).find(
        (d) =>
          /Share your referral link/i.test(d.textContent || "") &&
          d.querySelector("button")
      );
    if (scope) {
      const btns = Array.from(scope.querySelectorAll("button"));
      const closeBtn = btns.find(
        (b) => !/copy/i.test(b.textContent || "")
      );
      if (closeBtn) {
        closeBtn.click();
        return;
      }
    }
    document.dispatchEvent(
      new KeyboardEvent("keydown", { key: "Escape", code: "Escape", bubbles: true })
    );
  }

  // Ensure no stale modal is open
  if (findModalUrl()) {
    closeModal();
    await new Promise((r) => setTimeout(r, 250));
  }

  const cards = document.querySelectorAll('[data-testid="job-card"]');
  const card = cards[cardIndex];
  if (!card) return { error: "Card missing after re-render" };

  try {
    card.scrollIntoView({ behavior: "instant", block: "center" });
  } catch {
    // ignore
  }

  const referBtn = Array.from(card.querySelectorAll("button")).find((b) =>
    /refer\\s+and\\s+earn/i.test(b.textContent || "")
  );
  if (!referBtn) {
    return { error: "Refer and earn button not found on card" };
  }

  referBtn.click();

  let capturedUrl = "";
  const started = Date.now();
  while (Date.now() - started < 3500) {
    await new Promise((r) => setTimeout(r, 120));
    capturedUrl = findModalUrl();
    if (capturedUrl) break;
  }

  closeModal();
  await new Promise((r) => setTimeout(r, 180));

  if (!capturedUrl) {
    return { error: "Timed out reading referral link from modal" };
  }
  return { referralUrl: capturedUrl };
}

async function captureRenderedMicro1JobInWorkerTab(expectedTitle) {
  const cleanExpected = String(expectedTitle || "").replace(/\\s+/g, " ").trim().toLowerCase();
  const start = Date.now();
  while (Date.now() - start < 8500) {
    const bodyText = document.body ? document.body.innerText || "" : "";
    const hasRichSections =
      /About the opportunity|What you'll do|What you’ll do|Required qualifications|Application process/i.test(bodyText) &&
      /Role type|Location|Compensation/i.test(bodyText);
    const h1 = document.querySelector("h1");
    const h1Text = h1 ? h1.textContent.replace(/\\s+/g, " ").trim().toLowerCase() : "";
    const titleMatches = !cleanExpected || !h1Text || h1Text.includes(cleanExpected.slice(0, 12)) || cleanExpected.includes(h1Text.slice(0, 12));
    if (hasRichSections && titleMatches) {
      break;
    }
    await new Promise((r) => setTimeout(r, 250));
  }

  // Allow any last bullet points to settle
  await new Promise((r) => setTimeout(r, 200));

  const metaEls = Array.from(
    document.querySelectorAll('title, meta[name="description"], meta[property^="og:"], link[rel="canonical"]')
  ).map((el) => el.outerHTML);

  const ldScripts = Array.from(
    document.querySelectorAll('script[type="application/ld+json"]')
  ).map((el) => el.outerHTML);

  const mainEl = document.querySelector("main, article, [role='main']") || document.body;
  const clone = mainEl ? mainEl.cloneNode(true) : null;
  if (clone && clone.querySelectorAll) {
    clone.querySelectorAll("script, style, noscript, iframe, svg, form, input, textarea").forEach((n) => n.remove());
    clone.querySelectorAll("aside, div, section").forEach((el) => {
      const txt = (el.textContent || "").replace(/\\s+/g, " ").trim();
      if (txt.length < 700 && (/^(?:Apply now|Enter your email address|Continue with Google|Refer and Earn)/i.test(txt) || (/Continue with Google/i.test(txt) && /Continue with LinkedIn/i.test(txt)))) {
        el.remove();
      }
    });
  }

  return "<!DOCTYPE html><html><head>" + metaEls.join("") + "</head><body>" + (clone ? clone.innerHTML : "") + ldScripts.join("") + "</body></html>";
}

async function runMicro1Sync(payload) {
  const { portalOrigin, tabId, isActive, autoScroll, fullSweepArchive } = payload;

  await setState({
    ...DEFAULT_STATE,
    running: true,
    stopRequested: false,
    message: "Checking existing micro1 jobs on " + portalOrigin + "...",
  });

  const preRes = await fetch(portalOrigin + "/api/admin/import-micro1-batch", {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ mode: "preflight" }),
  });

  if (preRes.status === 401 || preRes.status === 403) {
    await setState({
      running: false,
      message: "Admin login required! Sign in at " + portalOrigin + "/admin first, then retry.",
    });
    return;
  }

  if (!preRes.ok) {
    await setState({
      running: false,
      message: "Preflight error (HTTP " + preRes.status + "). Check Portal URL.",
    });
    return;
  }

  const pre = await preRes.json();
  const activeJobIds = new Set(pre.existingJobIds || []);
  const activeUrls = new Set(pre.existingUrls || []);
  const activeTitles = new Set(pre.existingTitles || []);
  const inactiveJobIds = new Set(pre.inactiveJobIds || []);
  const sparseJobIds = new Set(pre.sparseJobIds || []);
  const sparseTitles = new Set(pre.sparseTitles || []);

  // Phase 1: Infinite-scroll loader
  let scrollReachedBottom = !autoScroll;
  let scrollRounds = 0;

  if (autoScroll) {
    let lastCount = 0;
    let stableChecks = 0;
    for (let round = 1; round <= 60; round += 1) {
      const curState = await getState();
      if (curState.stopRequested) {
        await setState({ running: false, message: "Sync stopped during infinite scroll." });
        return;
      }
      scrollRounds = round;
      const [{ result: count }] = await chrome.scripting.executeScript({
        target: { tabId },
        func: scrollStepAndCountCardsInTab,
      });
      await setState({
        scrollRounds: round,
        totalFound: count || 0,
        message: "Scrolling infinite feed... loaded " + (count || 0) + " opportunities (round " + round + ")",
      });
      if ((count || 0) > lastCount) {
        lastCount = count || 0;
        stableChecks = 0;
      } else {
        stableChecks += 1;
        if (stableChecks >= 3) {
          scrollReachedBottom = true;
          break;
        }
      }
    }
  }

  // Phase 2: Read all loaded cards
  const [{ result: scan }] = await chrome.scripting.executeScript({
    target: { tabId },
    func: readAllMicro1CardsInTab,
  });

  const allCards = (scan && scan.items) || [];
  const filterActive = Boolean(scan && scan.filterActive);

  if (allCards.length === 0) {
    await setState({
      running: false,
      message: "No micro1 job cards found. Open https://refer.micro1.ai/opportunities first.",
    });
    return;
  }

  const cardsToVisit = fullSweepArchive
    ? allCards
    : allCards.filter((c) => {
        const norm = normalizeTitleClient(c.title);
        return !activeTitles.has(norm) || sparseTitles.has(norm);
      });

  const fastSkipped = allCards.length - cardsToVisit.length;
  await setState({
    totalFound: allCards.length,
    queued: cardsToVisit.length,
    skipped: fastSkipped,
    message:
      cardsToVisit.length === 0
        ? "All " + allCards.length + " micro1 roles already have full details!"
        : "Found " + allCards.length + " roles (" + fastSkipped + " complete, syncing/upgrading " + cardsToVisit.length + ")...",
  });

  const seenJobIds = [];
  const recentResults = [];
  let created = 0;
  let updatedCount = 0;
  let reopened = 0;
  let skipped = fastSkipped;
  let failed = 0;

  let workerTab = null;
  try {
    if (cardsToVisit.length > 0) {
      workerTab = await chrome.tabs.create({ url: "about:blank", active: false });
    }

    for (let i = 0; i < cardsToVisit.length; i += 1) {
      const curState = await getState();
      if (curState.stopRequested) {
        await setState({
          running: false,
          message: "Stopped after " + i + "/" + cardsToVisit.length + " cards. Added " + created + ", upgraded " + updatedCount + ".",
        });
        return;
      }

      const card = cardsToVisit[i];
      await setState({
        processed: i + 1,
        currentTitle: card.title,
        message: "Capturing referral link (" + (i + 1) + "/" + cardsToVisit.length + "): " + card.title,
      });

      const [{ result: modalRes }] = await chrome.scripting.executeScript({
        target: { tabId },
        args: [card.cardIndex],
        func: clickCardAndCaptureReferralLinkInTab,
      });

      if (!modalRes || !modalRes.referralUrl) {
        failed += 1;
        recentResults.push({
          title: card.title,
          status: "error",
          referralUrl: (modalRes && modalRes.error) || "Modal capture failed",
        });
        await setState({ failed, recentResults: recentResults.slice(-20) });
        continue;
      }

      const referralUrl = modalRes.referralUrl;
      const jobId = extractMicro1UuidClient(referralUrl);
      if (jobId) seenJobIds.push(jobId);

      const isSparseById = Boolean(jobId && sparseJobIds.has(jobId));
      const isSparseByTitle = sparseTitles.has(normalizeTitleClient(card.title));
      const needsUpgrade = isSparseById || isSparseByTitle;

      // Skip already-active complete roles unless they need full-description upgrade
      if (jobId && activeJobIds.has(jobId) && !needsUpgrade) {
        skipped += 1;
        recentResults.push({ title: card.title, status: "duplicate", referralUrl });
        await setState({ skipped, recentResults: recentResults.slice(-20) });
        continue;
      }

      // Handle returning archived job (still open full tab if we want complete details!)
      if (jobId && inactiveJobIds.has(jobId)) {
        try {
          const reopenRes = await fetch(portalOrigin + "/api/admin/import-micro1-batch", {
            method: "POST",
            credentials: "include",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ mode: "reopen", jobId }),
          });
          const reopenData = await reopenRes.json().catch(() => ({}));
          if (reopenRes.ok && reopenData.status === "reopened") {
            reopened += 1;
            inactiveJobIds.delete(jobId);
            activeJobIds.add(jobId);
            recentResults.push({ title: card.title, status: "reopened", referralUrl });
            await setState({ reopened, recentResults: recentResults.slice(-20) });
            continue;
          }
        } catch {
          // fall through to import
        }
      }

      // Open referralUrl in hidden worker tab to scrape FULL rendered micro1 job page
      let renderedHtml = "";
      if (workerTab && workerTab.id) {
        try {
          await setState({
            message: "Opening referral tab for full job details (" + (i + 1) + "/" + cardsToVisit.length + "): " + card.title,
          });
          await chrome.tabs.update(workerTab.id, { url: referralUrl });
          await waitForTabComplete(workerTab.id, 12000);
          const [{ result: snapHtml }] = await chrome.scripting.executeScript({
            target: { tabId: workerTab.id },
            args: [card.title],
            func: captureRenderedMicro1JobInWorkerTab,
          });
          if (snapHtml && typeof snapHtml === "string") {
            renderedHtml = snapHtml;
          }
        } catch {
          renderedHtml = "";
        }
      }

      try {
        const impRes = await fetch(portalOrigin + "/api/admin/import-micro1-batch", {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            mode: "import",
            allowUpdateIfSparse: true,
            jobId,
            referralUrl,
            rawHtml: renderedHtml,
            title: card.title,
            pay: card.pay,
            skills: card.skills,
            openings: card.openings,
            postedText: card.postedText,
            referReward: card.referReward,
            isActive,
          }),
        });
        const impData = await impRes.json().catch(() => ({}));
        if (impRes.ok && impData.status === "created") {
          created += 1;
          if (jobId) activeJobIds.add(jobId);
          activeUrls.add(referralUrl);
          activeTitles.add(normalizeTitleClient(card.title));
          recentResults.push({
            title: (impData.job && impData.job.title) || card.title,
            status: "created",
            referralUrl: (impData.job && impData.job.referralUrl) || referralUrl,
          });
        } else if (impRes.ok && impData.status === "updated") {
          updatedCount += 1;
          if (jobId) {
            sparseJobIds.delete(jobId);
            activeJobIds.add(jobId);
          }
          sparseTitles.delete(normalizeTitleClient(card.title));
          recentResults.push({
            title: (impData.job && impData.job.title) || card.title,
            status: "updated",
            referralUrl: (impData.job && impData.job.referralUrl) || referralUrl,
          });
        } else if (impRes.ok && impData.status === "duplicate") {
          skipped += 1;
          recentResults.push({ title: card.title, status: "duplicate", referralUrl });
        } else {
          failed += 1;
          recentResults.push({
            title: card.title,
            status: "error",
            referralUrl: impData.error || "Import failed",
          });
        }
      } catch (err) {
        failed += 1;
        recentResults.push({
          title: card.title,
          status: "error",
          referralUrl: err instanceof Error ? err.message : "Network error",
        });
      }

      await setState({
        created: created + updatedCount,
        reopened,
        skipped,
        failed,
        recentResults: recentResults.slice(-20),
      });
      await sleep(140);
    }
  } finally {
    if (workerTab && workerTab.id) {
      chrome.tabs.remove(workerTab.id).catch(() => {});
    }
  }

  let archived = 0;
  let archiveNote = "";
  if (fullSweepArchive) {
    try {
      const recRes = await fetch(portalOrigin + "/api/admin/import-micro1-batch", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "reconcile",
          seenJobIds,
          fullSweepVerified: Boolean(autoScroll && scrollReachedBottom && !filterActive),
          filterActive,
        }),
      });
      const recData = await recRes.json().catch(() => ({}));
      if (recRes.ok && !recData.skippedReconcile) {
        archived = recData.archivedCount || 0;
        for (const aj of recData.archivedJobs || []) {
          recentResults.push({
            title: aj.title,
            status: "archived",
            referralUrl: "Expired on micro1 — set OFF",
          });
        }
      } else if (recData.reason) {
        archiveNote = " (" + recData.reason + ")";
      }
    } catch {
      // ignore archive error
    }
  }

  await setState({
    running: false,
    archived,
    currentTitle: "",
    recentResults: recentResults.slice(-20),
    message:
      "Done! Scanned " +
      allCards.length +
      " micro1 roles: +" +
      created +
      " new, " +
      updatedCount +
      " upgraded with full details, " +
      reopened +
      " reopened, " +
      archived +
      " archived OFF, " +
      skipped +
      " skipped." +
      archiveNote,
  });
}

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg && msg.type === "START_MICRO1_SYNC") {
    getState().then((cur) => {
      if (cur.running) {
        sendResponse({ ok: false });
        return;
      }
      runMicro1Sync(msg.payload);
      sendResponse({ ok: true });
    });
    return true;
  }
  if (msg && msg.type === "STOP_MICRO1_SYNC") {
    setState({ stopRequested: true, message: "Stopping after current role..." });
    sendResponse({ ok: true });
    return true;
  }
  return false;
});
`;

  const popupHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Insiders247 micro1 Sync</title>
  <style>
    * { box-sizing: border-box; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; }
    body { width: 360px; margin: 0; padding: 14px; background: #f8fafc; color: #0f172a; }
    .head { display: flex; align-items: center; gap: 10px; margin-bottom: 12px; }
    .badge { width: 32px; height: 32px; border-radius: 8px; background: #059669; color: #fff; font-weight: 800; font-size: 13px; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
    .tag { display: inline-block; background: #d1fae5; color: #065f46; font-size: 9px; font-weight: 800; padding: 2px 6px; border-radius: 999px; margin-left: 4px; }
    .title { font-size: 13px; font-weight: 700; }
    .sub { font-size: 11px; color: #5e5e5e; margin-top: 2px; }
    label { display: block; font-size: 11px; font-weight: 600; color: #333; margin: 8px 0 4px; }
    input[type="url"], select { width: 100%; height: 32px; padding: 4px 8px; border: 1px solid #cbd5e1; border-radius: 8px; font-size: 12px; background: #fff; }
    .check { display: flex; align-items: flex-start; gap: 6px; margin-top: 8px; font-size: 11px; color: #333; cursor: pointer; }
    button { width: 100%; margin-top: 10px; border: none; border-radius: 999px; padding: 10px; font-size: 12px; font-weight: 700; cursor: pointer; }
    .btn-primary { background: #059669; color: #fff; }
    .btn-primary:hover { background: #047857; }
    .btn-primary:disabled { opacity: 0.6; cursor: not-allowed; }
    .btn-stop { background: #dc2626; color: #fff; }
    .card { margin-top: 10px; border: 1px solid #e2e8f0; border-radius: 10px; background: #fff; padding: 10px; }
    .grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 5px; text-align: center; }
    .stat { background: #f8fafc; border-radius: 8px; padding: 6px 2px; }
    .stat strong { display: block; font-size: 13px; color: #0f172a; }
    .stat span { font-size: 9px; color: #5e5e5e; }
    .stat.new strong { color: #059669; }
    .stat.reopen strong { color: #2563eb; }
    .stat.arch strong { color: #d97706; }
    .msg { margin-top: 8px; font-size: 11px; line-height: 1.4; color: #0f172a; font-weight: 600; }
    .cur { margin-top: 4px; font-size: 11px; color: #059669; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .log { margin-top: 8px; max-height: 135px; overflow-y: auto; border-top: 1px solid #e2e8f0; padding-top: 6px; display: flex; flex-direction: column; gap: 4px; }
    .log-row { font-size: 10px; padding: 4px 6px; border-radius: 6px; background: #f8fafc; }
    .log-row.created { background: #ecfdf5; border-left: 3px solid #059669; }
    .log-row.updated { background: #eff6ff; border-left: 3px solid #2563eb; }
    .log-row.reopened { background: #eff6ff; border-left: 3px solid #2563eb; }
    .log-row.archived { background: #fef3c7; border-left: 3px solid #d97706; }
    .log-row.duplicate { background: #eef2ff; border-left: 3px solid #4f46e5; }
    .log-row.error { background: #fef2f2; border-left: 3px solid #dc2626; }
    .log-title { font-weight: 700; color: #0f172a; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .log-url { color: #475569; font-family: monospace; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  </style>
</head>
<body>
  <div class="head">
    <div class="badge">m1</div>
    <div>
      <div class="title">micro1 Infinite Sync <span class="tag">v1.1</span></div>
      <div class="sub">Run on refer.micro1.ai/opportunities</div>
    </div>
  </div>

  <label for="portalUrl">Insiders247 Portal URL</label>
  <input id="portalUrl" type="url" placeholder="https://insiders247.com" />

  <label for="publishMode">When New micro1 Jobs Are Found</label>
  <select id="publishMode">
    <option value="draft">Save as Draft (OFF - Review in Admin)</option>
    <option value="active">Directly Post (ON - Live for Users)</option>
  </select>

  <label class="check">
    <input id="autoScroll" type="checkbox" checked />
    <span>Auto-scroll infinite page until every opportunity loads</span>
  </label>

  <label class="check">
    <input id="fullSweepArchive" type="checkbox" />
    <span>Full sweep &amp; soft-archive closed roles (clicks all cards; slower)</span>
  </label>

  <button id="syncAllBtn" class="btn-primary" type="button">Sync All micro1 Opportunities</button>
  <button id="stopBtn" class="btn-stop" type="button" style="display:none;">Stop Sync</button>

  <div id="statusCard" class="card" style="display:none;">
    <div class="grid">
      <div class="stat new"><strong id="createdVal">0</strong><span>Added</span></div>
      <div class="stat reopen"><strong id="reopenedVal">0</strong><span>Reopened</span></div>
      <div class="stat arch"><strong id="archivedVal">0</strong><span>Archived</span></div>
      <div class="stat"><strong id="progressVal">0/0</strong><span>Queue</span></div>
    </div>
    <div id="msgVal" class="msg"></div>
    <div id="curVal" class="cur"></div>
    <div id="logList" class="log" style="display:none;"></div>
  </div>

  <script src="popup.js"></script>
</body>
</html>`;

  const popupJs = `const portalInput = document.getElementById("portalUrl");
const publishSelect = document.getElementById("publishMode");
const autoScrollCheck = document.getElementById("autoScroll");
const fullSweepCheck = document.getElementById("fullSweepArchive");
const syncAllBtn = document.getElementById("syncAllBtn");
const stopBtn = document.getElementById("stopBtn");

const statusCard = document.getElementById("statusCard");
const createdVal = document.getElementById("createdVal");
const reopenedVal = document.getElementById("reopenedVal");
const archivedVal = document.getElementById("archivedVal");
const progressVal = document.getElementById("progressVal");
const msgVal = document.getElementById("msgVal");
const curVal = document.getElementById("curVal");
const logList = document.getElementById("logList");

function renderState(state) {
  if (!state) return;
  const hasActivity = state.running || state.message || state.totalFound > 0;
  statusCard.style.display = hasActivity ? "block" : "none";
  createdVal.textContent = String(state.created || 0);
  reopenedVal.textContent = String(state.reopened || 0);
  archivedVal.textContent = String(state.archived || 0);
  progressVal.textContent = (state.processed || 0) + "/" + (state.queued || 0);
  msgVal.textContent = state.message || "";
  curVal.textContent = state.currentTitle ? "Processing: " + state.currentTitle : "";
  syncAllBtn.disabled = Boolean(state.running);
  stopBtn.style.display = state.running ? "block" : "none";

  const results = Array.isArray(state.recentResults) ? state.recentResults : [];
  if (results.length > 0) {
    logList.style.display = "flex";
    logList.replaceChildren();
    for (const r of results.slice().reverse()) {
      const row = document.createElement("div");
      row.className = "log-row " + (r.status || "");
      const titleEl = document.createElement("div");
      titleEl.className = "log-title";
      const badge =
        r.status === "created"
          ? "ADDED"
          : r.status === "updated"
            ? "UPGRADED"
            : r.status === "reopened"
              ? "REOPENED"
              : r.status === "archived"
                ? "ARCHIVED OFF"
                : r.status === "duplicate"
                  ? "SKIPPED"
                  : "FAILED";
      titleEl.textContent = "[" + badge + "] " + (r.title || "Role");
      const urlEl = document.createElement("div");
      urlEl.className = "log-url";
      urlEl.textContent = r.referralUrl || "";
      row.appendChild(titleEl);
      row.appendChild(urlEl);
      logList.appendChild(row);
    }
  } else {
    logList.style.display = "none";
  }
}

async function init() {
  let fallbackUrl = "https://insiders247.com";
  try {
    const res = await fetch(chrome.runtime.getURL("config.json"));
    const cfg = await res.json();
    if (cfg && cfg.defaultPortalUrl) fallbackUrl = cfg.defaultPortalUrl;
  } catch {
    // ignore
  }

  chrome.storage.local.get(
    ["portalUrl", "publishMode", "autoScroll", "fullSweepArchive", "micro1SyncState"],
    (stored) => {
      portalInput.value = (stored && stored.portalUrl) || fallbackUrl;
      if (stored && stored.publishMode) publishSelect.value = stored.publishMode;
      if (stored && typeof stored.autoScroll === "boolean") {
        autoScrollCheck.checked = stored.autoScroll;
      }
      if (stored && typeof stored.fullSweepArchive === "boolean") {
        fullSweepCheck.checked = stored.fullSweepArchive;
      }
      if (stored && stored.micro1SyncState) {
        renderState(stored.micro1SyncState);
      }
    }
  );
}

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && changes.micro1SyncState) {
    renderState(changes.micro1SyncState.newValue);
  }
});

syncAllBtn.addEventListener("click", async () => {
  let portalOrigin = "";
  try {
    const raw = (portalInput.value || "").trim().replace(/\\/+$/, "");
    const parsed = new URL(raw);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      throw new Error("Invalid URL");
    }
    portalOrigin = parsed.origin;
  } catch {
    renderState({ running: false, message: "Enter a valid http:// or https:// portal URL." });
    return;
  }

  const isActive = publishSelect.value === "active";
  const autoScroll = Boolean(autoScrollCheck.checked);
  const fullSweepArchive = Boolean(fullSweepCheck.checked);
  await chrome.storage.local.set({
    portalUrl: portalOrigin,
    publishMode: publishSelect.value,
    autoScroll,
    fullSweepArchive,
  });

  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab || !tab.id || !/refer\\.micro1\\.ai/i.test(tab.url || "")) {
    renderState({
      running: false,
      message: "Open https://refer.micro1.ai/opportunities in this tab first.",
    });
    return;
  }

  chrome.runtime.sendMessage({
    type: "START_MICRO1_SYNC",
    payload: {
      portalOrigin,
      tabId: tab.id,
      isActive,
      autoScroll,
      fullSweepArchive,
    },
  });
});

stopBtn.addEventListener("click", () => {
  chrome.runtime.sendMessage({ type: "STOP_MICRO1_SYNC" });
});

init();
`;

  const readmeTxt = `Insiders247 micro1 Opportunities Sync (v1.0)
=============================================

Install in Chrome:
1. Unzip this folder (e.g. Documents\\insiders247-micro1-sync).
2. Go to chrome://extensions -> enable "Developer mode" -> Click "Load unpacked".
3. Select the unzipped folder.

How micro1 Infinite-Scroll Sync Works:
1. Sign in to your Insiders247 Admin tab (/admin).
2. Open https://refer.micro1.ai/opportunities while signed in.
3. Click "Insiders247 micro1 Sync" -> pick Drafts or Active -> click "Sync All micro1 Opportunities".
4. It auto-scrolls the page to load every infinite-scroll opportunity, skips duplicates, clicks "Refer and earn" on each new card to capture your exact Share referral link modal URL, fetches full details, and binds that exact referral link to the Apply button.
`;

  return buildZipArchive([
    { name: "manifest.json", content: manifestJson },
    { name: "config.json", content: configJson },
    { name: "background.js", content: backgroundJs },
    { name: "popup.html", content: popupHtml },
    { name: "popup.js", content: popupJs },
    { name: "icon128.png", content: generateClipperIconPng(128, [5, 150, 105]) },
    { name: "README.txt", content: readmeTxt },
  ]);
}
