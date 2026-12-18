const { BrowserWindow, session } = require('electron');

const CHROME_USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/134.0.0.0 Safari/537.36';

const loginWindows = new Map(); // accountId -> BrowserWindow
const workerWindows = new Map(); // accountId -> BrowserWindow
const accountQueues = new Map(); // accountId -> Promise chain (serialize per account, parallel across accounts!)
const capturedAuthHeaders = new Map(); // accountId -> string

function getPartition(accountId) {
  const safeId = String(accountId || 'default').replace(/[^a-zA-Z0-9_-]/g, '_');
  return `persist:muse-${safeId}`;
}

function getHostname(urlStr) {
  try {
    return new URL(urlStr).hostname.replace(/^www\./, '').toLowerCase();
  } catch {
    return '';
  }
}

function attachHeaderSniffer(accountId, ses) {
  if (ses.__museSnifferAttached) return;
  ses.__museSnifferAttached = true;
  try {
    ses.webRequest.onBeforeSendHeaders({ urls: ['https://*/*'] }, (details, callback) => {
      const auth =
        details.requestHeaders?.Authorization ||
        details.requestHeaders?.authorization;
      if (typeof auth === 'string' && auth.length > 16 && !auth.toLowerCase().includes('undefined')) {
        capturedAuthHeaders.set(accountId, auth);
      }
      callback({ requestHeaders: details.requestHeaders });
    });
  } catch {
    // ignore sniffer error
  }
}

async function checkAccountSession({ accountId, loginUrl }) {
  const part = getPartition(accountId);
  const ses = session.fromPartition(part);
  const cookies = await ses.cookies.get({});
  const targetHost = getHostname(loginUrl || 'https://www.meta.ai');
  const matching = targetHost
    ? cookies.filter((c) => {
        const dom = String(c.domain || '').replace(/^\./, '').toLowerCase();
        return dom.includes(targetHost) || targetHost.includes(dom);
      })
    : cookies;

  // Check for typical auth/session cookie indicators
  const authLike = matching.filter((c) =>
    /(session|token|auth|sid|uid|user|c_user|xs|datr|sb|next-auth|__secure|jwt|access)/i.test(c.name),
  );

  const loggedIn = authLike.length > 0 || matching.length >= 3;
  return {
    accountId,
    loggedIn,
    cookieCount: matching.length,
    totalCookies: cookies.length,
    hasAuthToken: capturedAuthHeaders.has(accountId),
  };
}

function openLoginWindow({ accountId, label, loginUrl, onStatusChange }) {
  const safeUrl =
    typeof loginUrl === 'string' && /^https?:\/\//i.test(loginUrl.trim())
      ? loginUrl.trim()
      : 'https://www.meta.ai';

  const existing = loginWindows.get(accountId);
  if (existing && !existing.isDestroyed()) {
    existing.show();
    existing.focus();
    return { ok: true, reused: true };
  }

  const part = getPartition(accountId);
  const ses = session.fromPartition(part);
  ses.setUserAgent(CHROME_USER_AGENT);
  attachHeaderSniffer(accountId, ses);

  const win = new BrowserWindow({
    width: 1120,
    height: 780,
    minWidth: 800,
    minHeight: 560,
    backgroundColor: '#0b101d',
    title: `Đăng nhập Muse AI — ${label || accountId} (Đóng cửa sổ sau khi đăng nhập xong)`,
    autoHideMenuBar: true,
    webPreferences: {
      partition: part,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  win.webContents.setUserAgent(CHROME_USER_AGENT);

  // Allow OAuth popups (Google, Facebook, Meta, Apple) inside the same isolated account partition
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) {
      return {
        action: 'allow',
        overrideBrowserWindowOptions: {
          width: 560,
          height: 700,
          autoHideMenuBar: true,
          webPreferences: {
            partition: part,
            contextIsolation: true,
            nodeIntegration: false,
            sandbox: true,
          },
        },
      };
    }
    return { action: 'deny' };
  });

  const emitStatus = async () => {
    try {
      const info = await checkAccountSession({ accountId, loginUrl: safeUrl });
      const currentUrl = !win.isDestroyed() ? win.webContents.getURL() : safeUrl;
      onStatusChange?.({ ...info, currentUrl });
    } catch {
      // ignore
    }
  };

  win.webContents.on('did-finish-load', () => {
    emitStatus();
  });
  win.webContents.on('did-navigate', () => {
    emitStatus();
  });
  win.webContents.on('did-navigate-in-page', () => {
    emitStatus();
  });

  win.on('closed', () => {
    loginWindows.delete(accountId);
    emitStatus();
  });

  loginWindows.set(accountId, win);
  win.loadURL(safeUrl).catch(() => {});
  return { ok: true, reused: false };
}

async function logoutAccount({ accountId }) {
  const loginWin = loginWindows.get(accountId);
  if (loginWin && !loginWin.isDestroyed()) {
    loginWin.close();
  }
  loginWindows.delete(accountId);

  const workerWin = workerWindows.get(accountId);
  if (workerWin && !workerWin.isDestroyed()) {
    workerWin.close();
  }
  workerWindows.delete(accountId);
  capturedAuthHeaders.delete(accountId);

  const ses = session.fromPartition(getPartition(accountId));
  await ses.clearStorageData();
  await ses.clearCache();
  return { ok: true };
}

async function ensureWorkerWindow({ accountId, label, loginUrl, showWindow }) {
  const safeUrl =
    typeof loginUrl === 'string' && /^https?:\/\//i.test(loginUrl.trim())
      ? loginUrl.trim()
      : 'https://www.meta.ai';
  const targetHost = getHostname(safeUrl);
  const part = getPartition(accountId);
  const ses = session.fromPartition(part);
  ses.setUserAgent(CHROME_USER_AGENT);
  attachHeaderSniffer(accountId, ses);

  let win = workerWindows.get(accountId);
  if (!win || win.isDestroyed()) {
    win = new BrowserWindow({
      width: 1180,
      height: 820,
      show: Boolean(showWindow),
      backgroundColor: '#0b101d',
      title: `Muse AI Worker — ${label || accountId}`,
      autoHideMenuBar: true,
      webPreferences: {
        partition: part,
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
      },
    });
    win.webContents.setUserAgent(CHROME_USER_AGENT);
    win.on('closed', () => {
      workerWindows.delete(accountId);
    });
    workerWindows.set(accountId, win);
  } else {
    if (showWindow && !win.isVisible()) win.show();
    if (!showWindow && win.isVisible()) win.hide();
  }

  const currUrl = win.webContents.getURL() || '';
  if (!currUrl || !currUrl.toLowerCase().includes(targetHost)) {
    await win.loadURL(safeUrl);
    await new Promise((r) => setTimeout(r, 2200));
  }

  return { win, ses, safeUrl };
}

async function fetchImageAsDataUrl(ses, imgUrl) {
  if (!imgUrl) return null;
  if (imgUrl.startsWith('data:image/')) return imgUrl;

  const res = await ses.fetch(imgUrl, {
    method: 'GET',
    headers: { 'User-Agent': CHROME_USER_AGENT },
  });
  if (!res.ok) return null;
  const ct = (res.headers.get('content-type') || 'image/png').split(';')[0].trim();
  if (!ct.startsWith('image/')) return null;
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length < 4000) return null; // ignore tiny icons/spacers
  return `data:${ct};base64,${buf.toString('base64')}`;
}

async function runSingleSessionGeneration({
  accountId,
  label,
  loginUrl,
  prompt,
  aspectRatio,
  showWindow,
}) {
  const { win, ses, safeUrl } = await ensureWorkerWindow({
    accountId,
    label,
    loginUrl,
    showWindow,
  });

  const isMetaAi = getHostname(safeUrl).includes('meta.ai');
  const ratioNote = aspectRatio === '9:16' ? 'vertical 9:16 portrait' : 'widescreen 16:9 landscape';
  const finalPrompt = isMetaAi
    ? `Imagine ${prompt} (${ratioNote})`
    : `${prompt} (${ratioNote})`;

  // Track newly completed image network responses during this generation
  const networkImageCandidates = [];
  const startedAt = Date.now();
  const onCompleted = (details) => {
    if (details.statusCode !== 200) return;
    if (details.resourceType !== 'image' && details.resourceType !== 'xhr' && details.resourceType !== 'fetch') return;
    const url = details.url || '';
    if (!/^https?:\/\//i.test(url)) return;
    if (/favicon|avatar|profile|logo|icon|emoji|sprite|\.svg(\?|$)/i.test(url)) return;
    const ctHeader =
      details.responseHeaders?.['content-type']?.[0] ||
      details.responseHeaders?.['Content-Type']?.[0] ||
      '';
    if (
      ctHeader.startsWith('image/') ||
      /\.(png|jpe?g|webp)(\?|$)/i.test(url) ||
      /scontent|fbcdn|cdn|replicate|r2\.dev|amazonaws|googleusercontent|muse/i.test(url)
    ) {
      networkImageCandidates.push({ url, time: Date.now() });
    }
  };
  ses.webRequest.onCompleted({ urls: ['https://*/*'] }, onCompleted);

  try {
    // Step 1: Snapshot existing images on the page and submit prompt
    const submitResult = await win.webContents.executeJavaScript(
      `(() => {
        const existingImgs = Array.from(document.querySelectorAll('img'))
          .map(img => img.currentSrc || img.src || '')
          .filter(Boolean);

        // Find best prompt input
        const candidates = [
          ...Array.from(document.querySelectorAll('textarea')),
          ...Array.from(document.querySelectorAll('[contenteditable="true"][role="textbox"]')),
          ...Array.from(document.querySelectorAll('[contenteditable="true"]')),
          ...Array.from(document.querySelectorAll('input[type="text"], input:not([type])')),
        ].filter(el => {
          const rect = el.getBoundingClientRect();
          if (rect.width < 80 || rect.height < 18) return false;
          const style = window.getComputedStyle(el);
          if (style.visibility === 'hidden' || style.display === 'none') return false;
          if (el.disabled || el.readOnly) return false;
          const hint = ((el.placeholder || '') + ' ' + (el.getAttribute('aria-label') || '') + ' ' + (el.name || '')).toLowerCase();
          if (/(email|password|search|phone|otp|code|login|sign in|username)/i.test(hint)) return false;
          return true;
        });

        // Score candidates: prefer textarea/contenteditable with prompt/imagine/message hints
        candidates.sort((a, b) => {
          const score = (el) => {
            let s = 0;
            if (el.tagName === 'TEXTAREA') s += 30;
            if (el.getAttribute('contenteditable') === 'true') s += 25;
            const hint = ((el.placeholder || '') + ' ' + (el.getAttribute('aria-label') || '')).toLowerCase();
            if (/(prompt|imagine|describe|ask|create|generate|message|nhập|mô tả|vẽ)/i.test(hint)) s += 40;
            const r = el.getBoundingClientRect();
            s += Math.min(20, r.width / 30);
            return s;
          };
          return score(b) - score(a);
        });

        const input = candidates[0];
        if (!input) {
          return {
            ok: false,
            needsLogin: true,
            url: location.href,
            error: 'Không tìm thấy ô nhập prompt trên trang Muse AI (có thể bạn chưa đăng nhập hoặc đang ở trang chủ/login).'
          };
        }

        const promptText = ${JSON.stringify(finalPrompt)};
        input.focus();

        if (input.tagName === 'TEXTAREA' || input.tagName === 'INPUT') {
          const proto = input.tagName === 'TEXTAREA'
            ? window.HTMLTextAreaElement.prototype
            : window.HTMLInputElement.prototype;
          const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
          if (setter) setter.call(input, promptText);
          else input.value = promptText;
          input.dispatchEvent(new Event('input', { bubbles: true }));
          input.dispatchEvent(new Event('change', { bubbles: true }));
        } else {
          // contenteditable (Lexical / Slate / ProseMirror / Meta AI)
          try {
            document.execCommand('selectAll', false, null);
            document.execCommand('delete', false, null);
            document.execCommand('insertText', false, promptText);
          } catch {
            input.textContent = promptText;
            input.dispatchEvent(new InputEvent('input', { bubbles: true, data: promptText, inputType: 'insertText' }));
          }
        }

        // Try clicking a Generate / Create / Send button
        setTimeout(() => {
          const btns = Array.from(document.querySelectorAll('button, [role="button"]')).filter(b => {
            if (b.disabled) return false;
            const r = b.getBoundingClientRect();
            if (r.width < 20 || r.height < 20) return false;
            const txt = ((b.innerText || '') + ' ' + (b.getAttribute('aria-label') || '') + ' ' + (b.title || '')).toLowerCase();
            return /(generate|create|send|imagine|submit|draw|render|tạo|vẽ|gửi)/i.test(txt);
          });
          if (btns.length > 0) {
            btns[btns.length - 1].click();
          } else {
            input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true }));
            input.dispatchEvent(new KeyboardEvent('keypress', { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true }));
            input.dispatchEvent(new KeyboardEvent('keyup', { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true }));
          }
        }, 350);

        return { ok: true, existingImgs, url: location.href };
      })()`,
      true,
    );

    if (!submitResult?.ok) {
      return {
        ok: false,
        needsLogin: Boolean(submitResult?.needsLogin),
        error: submitResult?.error || 'Không gửi được prompt tới tab Muse AI.',
      };
    }

    const existingSet = new Set(submitResult.existingImgs || []);

    // Step 2: Poll for a newly rendered high-resolution generated image (up to 75 seconds)
    for (let attempt = 0; attempt < 62; attempt++) {
      await new Promise((r) => setTimeout(r, 1200));
      if (win.isDestroyed()) {
        return { ok: false, error: 'Cửa sổ Muse AI đã bị đóng trong lúc tạo ảnh.' };
      }

      // Check DOM for new large images
      const domFound = await win.webContents
        .executeJavaScript(
          `(() => {
            const old = new Set(${JSON.stringify([...existingSet])});
            const imgs = Array.from(document.querySelectorAll('img')).filter(img => {
              const src = img.currentSrc || img.src || '';
              if (!src || old.has(src)) return false;
              if (!img.complete) return false;
              if (img.naturalWidth < 256 || img.naturalHeight < 256) return false;
              if (/favicon|avatar|profile|logo|icon|emoji/i.test(src)) return false;
              return true;
            });
            if (imgs.length === 0) return null;
            // Pick the largest / latest image
            imgs.sort((a, b) => (b.naturalWidth * b.naturalHeight) - (a.naturalWidth * a.naturalHeight));
            const best = imgs[0];
            const src = best.currentSrc || best.src;
            let inlineDataUrl = null;
            try {
              const c = document.createElement('canvas');
              c.width = best.naturalWidth;
              c.height = best.naturalHeight;
              const ctx = c.getContext('2d');
              ctx.drawImage(best, 0, 0);
              inlineDataUrl = c.toDataURL('image/png');
            } catch {
              // tainted canvas - main process will fetch via authenticated session
            }
            return { src, width: best.naturalWidth, height: best.naturalHeight, inlineDataUrl };
          })()`,
          true,
        )
        .catch(() => null);

      if (domFound?.inlineDataUrl && domFound.inlineDataUrl.length > 5000) {
        return { ok: true, dataUrl: domFound.inlineDataUrl, sourceUrl: domFound.src };
      }
      if (domFound?.src) {
        const fetched = await fetchImageAsDataUrl(ses, domFound.src).catch(() => null);
        if (fetched) {
          return { ok: true, dataUrl: fetched, sourceUrl: domFound.src };
        }
      }

      // Fallback: check newly captured image CDN responses after 6s
      if (attempt >= 5 && networkImageCandidates.length > 0) {
        const recent = [...networkImageCandidates]
          .filter((c) => c.time > startedAt + 3500 && !existingSet.has(c.url))
          .reverse();
        for (const cand of recent.slice(0, 4)) {
          const fetched = await fetchImageAsDataUrl(ses, cand.url).catch(() => null);
          if (fetched && fetched.length > 25000) {
            return { ok: true, dataUrl: fetched, sourceUrl: cand.url };
          }
        }
      }
    }

    return {
      ok: false,
      error:
        'Quá thời gian chờ Muse AI trả ảnh (75s). Hãy bật "Hiện cửa sổ chạy" để kiểm tra xem tài khoản có yêu cầu xác nhận/đăng nhập lại không.',
    };
  } finally {
    try {
      ses.webRequest.onCompleted(null);
    } catch {
      // ignore
    }
  }
}

/**
 * Serializes tasks per-account so one account doesn't overwrite its own prompt input,
 * while different accounts run 100% concurrently in parallel BrowserWindows!
 */
function generateImageViaSession(params) {
  const id = params.accountId || 'default';
  const prev = accountQueues.get(id) || Promise.resolve();
  const next = prev
    .catch(() => {})
    .then(() => runSingleSessionGeneration(params));
  accountQueues.set(id, next);
  return next;
}

function setWorkerWindowsVisible(visible) {
  for (const [, win] of workerWindows.entries()) {
    if (!win.isDestroyed()) {
      if (visible) win.show();
      else win.hide();
    }
  }
  return { ok: true, count: workerWindows.size };
}

function closeAllMuseWindows() {
  for (const [, w] of loginWindows.entries()) {
    try {
      if (!w.isDestroyed()) w.close();
    } catch {}
  }
  loginWindows.clear();
  for (const [, w] of workerWindows.entries()) {
    try {
      if (!w.isDestroyed()) w.close();
    } catch {}
  }
  workerWindows.clear();
}

module.exports = {
  openLoginWindow,
  checkAccountSession,
  logoutAccount,
  generateImageViaSession,
  setWorkerWindowsVisible,
  closeAllMuseWindows,
};
