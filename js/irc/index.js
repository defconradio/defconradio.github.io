import {
  formatLocalNick,
  formatUsersToggleLabel,
  maskToken,
  normalizeMotd,
  pushSystemLine,
  resolveIrcApiUrl,
} from './state.js';

const TOKEN_STORAGE_KEY = 'dc_irc_token';

function buildUsersFragment(users) {
  const fragment = document.createDocumentFragment();
  for (const user of users) {
    const chip = document.createElement('span');
    chip.className = 'irc-token-chip';
    const nick = String(user.nick || '');
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'irc-inline-btn irc-danger-btn';
    btn.setAttribute('data-revoke-nick', nick);
    btn.title = maskToken(user.token);
    btn.setAttribute('aria-label', `Revoke token for ${nick}`);
    btn.textContent = '[\u00d7]';
    chip.append(document.createTextNode(`${nick} `), btn);
    fragment.appendChild(chip);
  }
  return fragment;
}

function buildLogFragment(motdLine, messages, isAdmin) {
  const fragment = document.createDocumentFragment();
  if (motdLine) {
    const motdEl = document.createElement('div');
    motdEl.className = 'irc-motd';
    const motdTime = motdLine.time ? `[${motdLine.time}]` : '';
    motdEl.textContent = `${motdTime}<${motdLine.nick}> [motd] ${motdLine.text}`;
    fragment.appendChild(motdEl);
  }
  for (const message of messages) {
    const row = document.createElement('div');
    if (isAdmin) {
      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'irc-inline-btn irc-danger-btn';
      delBtn.setAttribute('data-del-msg', String(message.id));
      delBtn.setAttribute('aria-label', `Delete message from ${String(message.nick || '')}`);
      delBtn.textContent = '[\u00d7]';
      row.appendChild(delBtn);
    }
    const timeEl = document.createElement('span');
    timeEl.className = 'irc-msg-time';
    timeEl.textContent = `[${String(message.time || '')}]`;

    const nickEl = document.createElement('span');
    nickEl.className = message.isAdmin ? 'irc-msg-nick is-admin' : 'irc-msg-nick';
    nickEl.textContent = `<${formatLocalNick(message.nick)}>`;

    row.append(timeEl, nickEl, document.createTextNode(` ${String(message.text || '')}`));
    fragment.appendChild(row);
  }
  return fragment;
}

export function initIrcDialog({ i18n, dialogs }) {
  const API_URL = resolveIrcApiUrl(window.location.hostname);

  const ircBtn = document.getElementById('talkBtn');
  const ircDialog = document.getElementById('ircDialog');
  const ircCloseBtn = document.getElementById('ircCloseBtn');
  const ircMaxBtn = document.getElementById('ircMaxBtn');
  const ircAuthForm = document.getElementById('ircAuthForm');
  const ircTokenInput = document.getElementById('ircTokenInput');
  const ircAuthError = document.getElementById('ircAuthError');
  const ircEmailInput = document.getElementById('ircEmailInput');
  const ircSendTokenBtn = document.getElementById('ircSendTokenBtn');
  const ircConnectBtn = document.getElementById('ircConnectBtn');
  const ircAuthStatus = document.getElementById('ircAuthStatus');
  const ircRoom = document.getElementById('ircRoom');
  const ircStatusText = document.getElementById('ircStatusText');
  const ircWipeBtn = document.getElementById('ircWipeBtn');
  const ircLogoutBtn = document.getElementById('ircLogoutBtn');
  const ircAdminBar = document.getElementById('ircAdminBar');
  const ircGenTokenForm = document.getElementById('ircGenTokenForm');
  const ircNewNickInput = document.getElementById('ircNewNickInput');
  const ircGeneratedToken = document.getElementById('ircGeneratedToken');
  const ircTokenList = document.getElementById('ircTokenList');
  const ircUsersToggle = document.getElementById('ircUsersToggle');
  const ircLog = document.getElementById('ircLog');
  const ircSendForm = document.getElementById('ircSendForm');
  const ircUserPrompt = document.getElementById('ircUserPrompt');
  const ircMsgInput = document.getElementById('ircMsgInput');

  if (!ircBtn || !ircDialog) return;

  let currentToken = localStorage.getItem(TOKEN_STORAGE_KEY) || '';
  let pollTimer = null;
  let syncInFlight = false;
  let syncQueued = false;
  let syncAbortController = null;
  let lastLogKey = null;
  let lastUsersKey = null;
  let systemLines = [];
  let activeUserTokens = new Map();
  let connecting = false;

  function stopPolling() {
    if (pollTimer) {
      clearInterval(pollTimer);
      pollTimer = null;
    }
    syncQueued = false;
    if (syncAbortController) {
      syncAbortController.abort();
      syncAbortController = null;
    }
  }

  function setLockedUI(errorMsg = '') {
    stopPolling();
    systemLines = [];
    lastLogKey = null;
    lastUsersKey = null;
    ircRoom.hidden = true;
    ircAdminBar.hidden = true;
    ircTokenList.hidden = true;
    ircUsersToggle.setAttribute('aria-expanded', 'false');
    ircUsersToggle.textContent = formatUsersToggleLabel(0, false);
    activeUserTokens = new Map();
    ircWipeBtn.hidden = true;
    ircLogoutBtn.hidden = true;
    ircAuthForm.hidden = false;
    ircStatusText.textContent = '[locked]';
    ircAuthStatus.hidden = true;
    ircAuthError.textContent = errorMsg;
    ircAuthError.hidden = !errorMsg;
  }

  function setConnecting(on) {
    ircConnectBtn.classList.toggle('is-connecting', on);
    ircConnectBtn.setAttribute('aria-busy', String(on));
    if (on) {
      ircAuthError.hidden = true;
      ircAuthStatus.textContent = 'Connecting... the server may be waking up.';
      ircAuthStatus.hidden = false;
    } else if (!ircAuthStatus.hidden) {
      ircAuthStatus.hidden = true;
      ircAuthStatus.textContent = '';
    }
  }

  function renderSystemLines() {
    for (const existing of ircLog.querySelectorAll('.irc-system-line')) {
      existing.remove();
    }
    for (const text of systemLines) {
      const line = document.createElement('div');
      line.className = 'irc-system-line';
      line.setAttribute('role', 'status');
      line.textContent = `! ${text}`;
      ircLog.appendChild(line);
    }
  }

  function appendSystemLine(text) {
    systemLines = pushSystemLine(systemLines, text, 3);
    renderSystemLines();
    ircLog.scrollTop = ircLog.scrollHeight;
  }

  async function syncIrc(opts = {}) {
    if (!currentToken) return false;
    if (syncInFlight) {
      if (!opts.connecting) syncQueued = true;
      return false;
    }
    syncInFlight = true;
    const controller = typeof AbortController === 'function' ? new AbortController() : null;
    syncAbortController = controller;
    if (opts.connecting) ircStatusText.textContent = '[connecting]';
    try {
      const res = await fetch(`${API_URL}/messages`, {
        headers: { 'x-token': currentToken },
        cache: 'no-store',
        signal: controller ? controller.signal : undefined,
      });
      if (!res.ok) {
        if (res.status === 401) {
          localStorage.removeItem(TOKEN_STORAGE_KEY);
          currentToken = '';
          setLockedUI('Access denied: invalid or revoked token.');
        } else {
          ircStatusText.textContent = '[connecting]';
          if (!ircAuthForm.hidden) {
            ircAuthError.textContent = 'Server is waking up - try again in a few seconds.';
            ircAuthError.hidden = false;
          }
        }
        return false;
      }

      const data = await res.json();
      const motdLine = normalizeMotd(data.motd);
      ircAuthForm.hidden = true;
      ircAuthError.hidden = true;
      ircRoom.hidden = false;
      ircLogoutBtn.hidden = false;
      ircStatusText.textContent = '[connected]';
      ircUserPrompt.textContent = `${formatLocalNick(data.me)}$`;

      const admin = Boolean(data.isAdmin);
      ircWipeBtn.hidden = !admin;
      ircAdminBar.hidden = !admin;

      if (admin && Array.isArray(data.activeUsers)) {
        activeUserTokens = new Map(data.activeUsers.map((u) => [u.nick, u.token]));
        const usersKey = JSON.stringify(data.activeUsers.map((u) => [u.nick, maskToken(u.token)]));
        if (usersKey !== lastUsersKey) {
          lastUsersKey = usersKey;
          ircTokenList.replaceChildren(buildUsersFragment(data.activeUsers));
          ircUsersToggle.textContent = formatUsersToggleLabel(
            data.activeUsers.length,
            !ircTokenList.hidden
          );
        }
      }

      const messages = Array.isArray(data.messages) ? data.messages : [];
      const logKey = JSON.stringify({ motdLine, admin, messages });
      if (logKey !== lastLogKey) {
        const wasAtBottom = ircLog.scrollHeight - ircLog.scrollTop <= ircLog.clientHeight + 40;
        lastLogKey = logKey;
        ircLog.replaceChildren(buildLogFragment(motdLine, messages, admin));
        if (wasAtBottom) ircLog.scrollTop = ircLog.scrollHeight;
        renderSystemLines();
      }
      return true;
    } catch (err) {
      if (err && err.name === 'AbortError') return false;
      ircStatusText.textContent = '[offline]';
      if (!ircAuthForm.hidden) {
        ircAuthError.textContent =
          'Cannot reach the server - it may still be waking up. Try again in a few seconds.';
        ircAuthError.hidden = false;
      }
      return false;
    } finally {
      if (syncAbortController === controller) syncAbortController = null;
      syncInFlight = false;
      if (syncQueued && ircDialog.open && currentToken && !document.hidden) {
        syncQueued = false;
        void syncIrc();
      }
    }
  }

  function startPolling() {
    stopPolling();
    pollTimer = setInterval(() => {
      if (ircDialog.open && currentToken && !document.hidden) void syncIrc();
    }, 3000);
  }

  function closeIrcDialog() {
    stopPolling();
    dialogs.closeDialog(ircDialog, ircBtn);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden || !ircDialog.open || !currentToken) return;
    void syncIrc();
  });

  ircBtn.addEventListener('click', async () => {
    if (ircDialog.open) {
      closeIrcDialog();
      return;
    }
    dialogs.openDialog(ircDialog, ircBtn);
    if (currentToken) {
      const ok = await syncIrc({ connecting: true });
      if (ok) startPolling();
    } else {
      setLockedUI();
      ircTokenInput.focus();
    }
  });

  ircDialog.addEventListener('close', () => {
    stopPolling();
    ircBtn.setAttribute('aria-expanded', 'false');
  });

  ircCloseBtn.addEventListener('click', closeIrcDialog);
  ircMaxBtn.addEventListener('click', closeIrcDialog);

  ircDialog.addEventListener('click', (event) => {
    if (!dialogs.isBackdropClick(ircDialog, event)) return;
    const nowBtn = document.getElementById('nowBtn');
    if (dialogs.insideRect(event, nowBtn)) {
      dialogs.switchTo(ircDialog, ircBtn, nowBtn);
    } else {
      closeIrcDialog();
    }
  });

  ircAuthForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const val = ircTokenInput.value.trim();
    if (!val || connecting) return;
    connecting = true;
    currentToken = val;
    localStorage.setItem(TOKEN_STORAGE_KEY, currentToken);
    ircTokenInput.value = '';
    setConnecting(true);
    try {
      const ok = await syncIrc({ connecting: true });
      if (ok) {
        startPolling();
        ircMsgInput.focus();
      }
    } finally {
      setConnecting(false);
      connecting = false;
    }
  });

  ircSendTokenBtn.addEventListener('click', async () => {
    ircAuthError.hidden = true;
    ircAuthStatus.hidden = true;
    const email = ircEmailInput.value.trim();
    if (!email) {
      ircAuthError.textContent = 'Enter your email address first.';
      ircAuthError.hidden = false;
      ircEmailInput.focus();
      return;
    }
    ircSendTokenBtn.disabled = true;
    ircSendTokenBtn.classList.add('is-connecting');
    ircSendTokenBtn.setAttribute('aria-busy', 'true');
    try {
      const lang = i18n.getLocale();
      const res = await fetch(`${API_URL}/invite`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, lang }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const wait = data.retryAfterSeconds
          ? ` (about ${Math.ceil(data.retryAfterSeconds / 60)} min)`
          : '';
        ircAuthError.textContent =
          (data.error || 'Could not send the email - try again later.') + wait;
        ircAuthError.hidden = false;
      } else {
        ircAuthStatus.textContent = 'Token sent to your email. Check your inbox (and spam).';
        ircAuthStatus.hidden = false;
        ircEmailInput.value = '';
        ircTokenInput.focus();
      }
    } catch (err) {
      console.error('invite failed:', err);
      ircAuthError.textContent = 'Network error - try again later.';
      ircAuthError.hidden = false;
    } finally {
      ircSendTokenBtn.disabled = false;
      ircSendTokenBtn.classList.remove('is-connecting');
      ircSendTokenBtn.setAttribute('aria-busy', 'false');
    }
  });

  ircLogoutBtn.addEventListener('click', () => {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    currentToken = '';
    setLockedUI();
    ircTokenInput.focus();
  });

  ircSendForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const text = ircMsgInput.value.trim();
    if (!text || !currentToken) return;
    ircMsgInput.value = '';
    try {
      const res = await fetch(`${API_URL}/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-token': currentToken },
        body: JSON.stringify({ text }),
      });
      if (res.ok) {
        systemLines = [];
      } else {
        const data = await res.json().catch(() => ({}));
        const fallback =
          res.status === 429 ? 'Slow down - too many messages.' : 'Message could not be sent.';
        appendSystemLine(data.error || fallback);
      }
    } catch (err) {
      console.error('send failed:', err);
      appendSystemLine('Network error - message not sent.');
    }
    void syncIrc();
  });

  ircGenTokenForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const nick = ircNewNickInput.value.trim() || 'guest';
    const res = await fetch(`${API_URL}/admin/tokens`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-token': currentToken },
      body: JSON.stringify({ nick }),
    });
    if (!res.ok) return;
    const data = await res.json().catch(() => ({}));
    if (data.token) {
      ircGeneratedToken.textContent = `${data.nick}: ${data.token}`;
      ircNewNickInput.value = '';
      void syncIrc();
    }
  });

  ircUsersToggle.addEventListener('click', () => {
    const expand = ircTokenList.hidden;
    ircTokenList.hidden = !expand;
    ircUsersToggle.setAttribute('aria-expanded', String(expand));
    const count = ircTokenList.querySelectorAll('.irc-token-chip').length;
    ircUsersToggle.textContent = formatUsersToggleLabel(count, expand);
  });

  ircTokenList.addEventListener('click', async (event) => {
    const btn = event.target.closest('[data-revoke-nick]');
    if (!btn) return;
    const nick = btn.getAttribute('data-revoke-nick');
    const tok = activeUserTokens.get(nick);
    if (!tok) return;
    await fetch(`${API_URL}/admin/tokens/${encodeURIComponent(tok)}`, {
      method: 'DELETE',
      headers: { 'x-token': currentToken },
    });
    void syncIrc();
  });

  ircLog.addEventListener('click', async (event) => {
    const btn = event.target.closest('[data-del-msg]');
    if (!btn) return;
    const id = btn.getAttribute('data-del-msg');
    await fetch(`${API_URL}/admin/messages/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: { 'x-token': currentToken },
    });
    void syncIrc();
  });

  ircWipeBtn.addEventListener('click', async () => {
    await fetch(`${API_URL}/admin/messages`, {
      method: 'DELETE',
      headers: { 'x-token': currentToken },
    });
    void syncIrc();
  });
}
