import {
  NOW_CONTENT,
  getNowFileForLocale,
  isOfflineErrorMessage,
  parseMarkdownBlocks,
} from './render.js';

function appendInlineNodes(parent, tokens) {
  for (const token of tokens) {
    if (token.type === 'link') {
      const a = document.createElement('a');
      a.href = token.href;
      a.className = 'terminal-link';
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.textContent = token.label;
      parent.appendChild(a);
    } else if (token.type === 'strong') {
      const strong = document.createElement('strong');
      strong.textContent = token.value;
      parent.appendChild(strong);
    } else {
      parent.appendChild(document.createTextNode(token.value));
    }
  }
}

function renderBlocksInto(container, markdown) {
  const fragment = document.createDocumentFragment();
  for (const block of parseMarkdownBlocks(markdown)) {
    if (block.type === 'heading') {
      const div = document.createElement('div');
      div.className = 'now-heading';
      div.appendChild(document.createTextNode(`${'#'.repeat(block.level)} `));
      appendInlineNodes(div, block.children);
      fragment.appendChild(div);
    } else if (block.type === 'list') {
      const ul = document.createElement('ul');
      ul.className = 'now-list';
      for (const itemTokens of block.items) {
        const li = document.createElement('li');
        appendInlineNodes(li, itemTokens);
        ul.appendChild(li);
      }
      fragment.appendChild(ul);
    } else {
      const p = document.createElement('p');
      appendInlineNodes(p, block.children);
      fragment.appendChild(p);
    }
  }
  container.replaceChildren(fragment);
}

export function initNowDialog({ i18n, dialogs }) {
  const nowBtn = document.getElementById('nowBtn');
  const nowDialog = document.getElementById('nowDialog');
  const nowCloseBtn = document.getElementById('nowCloseBtn');
  const nowMaxBtn = document.getElementById('nowMaxBtn');
  const typedCommand = document.getElementById('typedCommand');
  const terminalOutput = document.getElementById('terminalOutput');
  const terminalIdlePrompt = document.getElementById('terminalIdlePrompt');

  if (!nowBtn || !nowDialog || !nowCloseBtn || !nowMaxBtn || !typedCommand || !terminalOutput) {
    return;
  }

  let loadSequence = 0;
  let bootTimer = null;
  const markdownCache = new Map();

  function activeFile() {
    return getNowFileForLocale(i18n.getLocale());
  }

  function currentCommand() {
    return `cat ${activeFile()}`;
  }

  function updateDialogDescription() {
    const desc = document.getElementById('nowDialogDesc');
    if (desc) desc.textContent = i18n.t('now.desc', { command: currentCommand() });
  }

  async function fetchMarkdown(file, { bypassCache = false } = {}) {
    if (!bypassCache && markdownCache.has(file)) {
      return markdownCache.get(file);
    }
    const response = await fetch(file, bypassCache ? { cache: 'no-store' } : {});
    if (!response.ok) throw new Error(`HTTP ${response.status} (${response.statusText})`);
    const text = await response.text();
    markdownCache.set(file, text);
    return text;
  }

  function renderLoadFailure(message, file) {
    const attemptedAt = new Date().toLocaleTimeString(i18n.formatTag());
    const isOffline = isOfflineErrorMessage(message);

    const summary = document.createElement('p');
    const title = document.createElement('strong');
    title.textContent = i18n.t('now.errorTitle', { file });
    const code = document.createElement('code');
    code.textContent = message;
    summary.append(
      title,
      document.createTextNode(` ${i18n.t('now.errorReason')} `),
      code,
      document.createTextNode(isOffline ? `. ${i18n.t('now.offline')}` : '.'),
      document.createElement('br'),
      document.createTextNode(i18n.t('now.attemptedAt', { time: attemptedAt }))
    );

    const retryLine = document.createElement('p');
    const retryBtn = document.createElement('button');
    retryBtn.type = 'button';
    retryBtn.className = 'terminal-link';
    retryBtn.id = 'retryNowBtn';
    retryBtn.textContent = i18n.t('now.retryAction');
    retryBtn.addEventListener('click', () => void loadNowMarkdown({ bypassCache: true }), { once: true });
    retryLine.append(document.createTextNode(`${i18n.t('now.retry')} `), retryBtn);

    terminalOutput.replaceChildren(summary, retryLine);
  }

  function renderEnglishFallback(markdown) {
    const notice = document.createElement('p');
    notice.className = 'terminal-notice';
    notice.setAttribute('role', 'note');
    notice.textContent = i18n.t('now.fallbackNotice');

    const host = document.createElement('div');
    host.className = 'now-content-en';
    host.lang = 'en';
    renderBlocksInto(host, markdown);

    terminalOutput.replaceChildren(notice, host);
  }

  async function loadNowMarkdown(opts = {}) {
    const sequence = ++loadSequence;
    const file = activeFile();
    terminalOutput.setAttribute('aria-live', 'polite');

    try {
      const markdown = await fetchMarkdown(file, opts);
      if (sequence !== loadSequence) return;
      renderBlocksInto(terminalOutput, markdown);
    } catch (err) {
      console.warn(err);
      if (sequence !== loadSequence) return;
      const message = err && err.message ? err.message : i18n.t('now.unknownError');
      if (file === NOW_CONTENT.en) {
        renderLoadFailure(message, file);
        return;
      }
      try {
        const fallbackMarkdown = await fetchMarkdown(NOW_CONTENT.en);
        if (sequence !== loadSequence) return;
        renderEnglishFallback(fallbackMarkdown);
      } catch (fallbackErr) {
        console.warn(fallbackErr);
        if (sequence !== loadSequence) return;
        renderLoadFailure(message, file);
      }
    }
  }

  function stopBootSequence() {
    if (bootTimer !== null) {
      clearTimeout(bootTimer);
      bootTimer = null;
    }
  }

  function runBootSequence() {
    const command = currentCommand();
    let index = 0;
    typedCommand.textContent = '';
    terminalOutput.hidden = true;
    if (terminalIdlePrompt) terminalIdlePrompt.hidden = true;
    stopBootSequence();

    function typeNext() {
      if (index < command.length) {
        typedCommand.textContent += command.charAt(index);
        index += 1;
        bootTimer = setTimeout(typeNext, 65);
      } else {
        bootTimer = setTimeout(() => {
          terminalOutput.hidden = false;
          if (terminalIdlePrompt) terminalIdlePrompt.hidden = false;
        }, 250);
      }
    }

    typeNext();
  }

  function closeNowDialog() {
    stopBootSequence();
    dialogs.closeDialog(nowDialog, nowBtn);
  }

  nowBtn.addEventListener('click', () => {
    if (nowDialog.open) {
      closeNowDialog();
      return;
    }
    updateDialogDescription();
    dialogs.openDialog(nowDialog, nowBtn);
    runBootSequence();
    void loadNowMarkdown();
  });

  const nowChatLink = document.getElementById('nowChatLink');
  if (nowChatLink) {
    nowChatLink.addEventListener('click', (event) => {
      event.preventDefault();
      dialogs.switchTo(nowDialog, nowBtn, document.getElementById('talkBtn'));
    });
  }

  i18n.onChange(() => {
    updateDialogDescription();
    if (nowDialog.open) void loadNowMarkdown();
  });

  nowDialog.addEventListener('close', () => {
    stopBootSequence();
    nowBtn.setAttribute('aria-expanded', 'false');
  });

  nowCloseBtn.addEventListener('click', closeNowDialog);
  nowMaxBtn.addEventListener('click', closeNowDialog);

  nowDialog.addEventListener('click', (event) => {
    if (!dialogs.isBackdropClick(nowDialog, event)) return;
    const talkBtn = document.getElementById('talkBtn');
    if (dialogs.insideRect(event, talkBtn)) {
      dialogs.switchTo(nowDialog, nowBtn, talkBtn);
    } else {
      closeNowDialog();
    }
  });
}
