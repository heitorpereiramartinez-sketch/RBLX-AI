const $ = selector => document.querySelector(selector);
const messagesEl = $('#messages');
const welcomeEl = $('#welcome');
const inputEl = $('#messageInput');
const sendButton = $('#sendButton');
let history = [];
let busy = false;
let waitingApproval = false;
let authMode = 'login';
let toastTimer;

function toast(message) {
  const el = $('#toast');
  el.textContent = message;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 4200);
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, char => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[char]);
}

function renderMarkdown(text) {
  const escaped = escapeHtml(text);
  const codeBlocks = [];
  let html = escaped.replace(/```([\w-]*)\n?([\s\S]*?)```/g, (_, lang, code) => {
    const placeholder = `%%CODE${codeBlocks.length}%%`;
    codeBlocks.push(`<pre><code>${code.trim()}</code></pre>`);
    return placeholder;
  });
  html = html
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/^### (.+)$/gm, '<strong>$1</strong>')
    .replace(/^## (.+)$/gm, '<strong>$1</strong>')
    .replace(/^# (.+)$/gm, '<strong>$1</strong>')
    .replace(/^[-*] (.+)$/gm, '• $1')
    .split(/\n{2,}/).map(block => `<p>${block.replace(/\n/g, '<br>')}</p>`).join('');
  return html.replace(/%%CODE(\d+)%%/g, (_, index) => codeBlocks[Number(index)]);
}

function addMessage(role, text, options = {}) {
  welcomeEl.classList.add('hidden');
  messagesEl.classList.add('visible');
  const row = document.createElement('article');
  row.className = `message ${role}`;
  const avatar = role === 'user' ? 'R' : '✳';
  row.innerHTML = `<div class="message-avatar">${avatar}</div><div class="message-body">${renderMarkdown(text || '')}</div>`;
  messagesEl.append(row);
  if (options.pendingAction) addPendingCard(row.querySelector('.message-body'), options.pendingAction);
  messagesEl.scrollTop = messagesEl.scrollHeight;
  return row;
}

function addPendingCard(target, action) {
  waitingApproval = true;
  sendButton.disabled = true;
  const card = document.createElement('div');
  card.className = 'pending-card';
  card.innerHTML = `<div class="pending-top"><span>◇</span> APPROVAL REQUIRED</div><p>The AI wants to run <code>${escapeHtml(action.name)}</code> in your Studio. Review the arguments before continuing.</p><pre class="pending-code">${escapeHtml(JSON.stringify(action.arguments, null, 2))}</pre><div class="approve-row"><button class="cancel-button" data-cancel>Cancel</button><button class="approve-button" data-approve>Review and apply</button></div>`;
  target.append(card);
  card.querySelector('[data-cancel]').addEventListener('click', () => {
    waitingApproval = false;
    sendButton.disabled = busy;
    if (history.at(-1)?.role === 'assistant' && history.at(-1)?.tool_calls) history.pop();
    fetch('/api/cancel', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token: action.token }) }).catch(() => {});
    card.innerHTML = '<div class="pending-top">Action cancelled</div><p>No tool was run. You can keep chatting.</p>';
  });
  card.querySelector('[data-approve]').addEventListener('click', async event => {
    const button = event.currentTarget;
    button.disabled = true;
    busy = true;
    button.textContent = 'Running…';
    card.querySelector('[data-cancel]').disabled = true;
    try {
      const result = await post('/api/approve', { history, token: action.token });
      history = result.history || history;
      waitingApproval = false;
      card.innerHTML = '<div class="pending-top">✓ Tool executed</div><p>Studio responded. Check the result below.</p>';
      if (result.pendingAction) addMessage('assistant', result.text, { pendingAction: result.pendingAction });
      else addMessage('assistant', result.text);
    } catch (error) {
      waitingApproval = false;
      if (history.at(-1)?.role === 'assistant' && history.at(-1)?.tool_calls) history.pop();
      button.disabled = true;
      button.textContent = 'Result not confirmed';
      card.querySelector('.pending-top').textContent = 'Check Studio before trying again';
      toast(`${error.message} The tool may have already run; check Studio before repeating.`);
    } finally {
      busy = false;
      sendButton.disabled = waitingApproval;
    }
  });
}

function addTyping() {
  const row = document.createElement('article');
  row.className = 'message assistant typing-row';
  row.innerHTML = '<div class="message-avatar">✳</div><div class="message-body"><span class="typing"><i></i><i></i><i></i></span></div>';
  messagesEl.append(row);
  messagesEl.scrollTop = messagesEl.scrollHeight;
  return row;
}

async function post(url, data = {}) {
  const response = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(data) });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || 'The request failed.');
  return result;
}

async function submit(text) {
  const clean = text.trim();
  if (!clean || busy || waitingApproval) return;
  inputEl.value = '';
  resizeInput();
  addMessage('user', clean);
  const typing = addTyping();
  busy = true;
  sendButton.disabled = true;
  try {
    const result = await post('/api/chat', { history, text: clean });
    history = result.history || history;
    typing.remove();
    addMessage('assistant', result.text, { pendingAction: result.pendingAction });
  } catch (error) {
    typing.remove();
    addMessage('assistant', `Could not complete the request: ${error.message}`);
  } finally {
    busy = false;
    sendButton.disabled = waitingApproval;
    inputEl.focus();
  }
}

function resizeInput() {
  inputEl.style.height = 'auto';
  inputEl.style.height = `${Math.min(inputEl.scrollHeight, 150)}px`;
}

async function refreshStatus() {
  try {
    const response = await fetch('/api/status');
    const status = await response.json();
    if (!status.authConfigured) $('#projectStatus').textContent = 'Configure login in .env';
    else if (!status.modelConfigured) $('#projectStatus').textContent = 'Configure the API in .env';
    else $('#projectStatus').textContent = status.connected ? 'Connected to Studio' : 'Ready to connect';
    $('#connectionDot').classList.toggle('online', Boolean(status.connected));
  } catch {}
}

function setAuthMode(mode) {
  authMode = mode;
  $('#authMessage').textContent = '';
  $('#authMessage').className = 'auth-message';
  $('#authTitle').innerHTML = mode === 'signup' ? 'Create your account<br><span>and start building.</span>' : 'Log in to<br><span>build without limits.</span>';
  $('#authSubmit').innerHTML = mode === 'signup' ? 'Create account <span>→</span>' : 'Log in <span>→</span>';
  $('#authPassword').autocomplete = mode === 'signup' ? 'new-password' : 'current-password';
  $('#authSwitch').innerHTML = mode === 'signup'
    ? 'Already have an account? <button type="button" id="authToggle">Log in</button>'
    : 'Don\'t have an account? <button type="button" id="authToggle">Sign up</button>';
  $('#authToggle').addEventListener('click', () => setAuthMode(authMode === 'login' ? 'signup' : 'login'));
}

function revealSignedIn(user) {
  $('#authScreen').classList.add('hidden');
  $('#userEmail').textContent = user.email || '';
  $('#profileEmail').textContent = user.email || 'Account connected';
  refreshStatus();
}

async function initializeAuth() {
  setAuthMode('login');
  try {
    const statusResponse = await fetch('/api/status');
    const status = await statusResponse.json();
    if (!status.authConfigured) {
      $('#authMessage').textContent = 'The administrator needs to configure Supabase in .env to enable login.';
      $('#authMessage').classList.add('error');
      return;
    }
    const response = await fetch('/api/auth/me');
    if (response.ok) {
      const data = await response.json();
      revealSignedIn(data.user);
    } else if (response.status >= 500) {
      $('#authMessage').textContent = 'Could not validate the session. Check your Supabase settings.';
      $('#authMessage').classList.add('error');
    }
  } catch {
    $('#authMessage').textContent = 'Could not reach the local server. Start node server.mjs and reload.';
    $('#authMessage').classList.add('error');
  }
}

$('#authForm').addEventListener('submit', async event => {
  event.preventDefault();
  const email = $('#authEmail').value.trim();
  const password = $('#authPassword').value;
  const button = $('#authSubmit');
  const message = $('#authMessage');
  button.disabled = true;
  message.textContent = authMode === 'signup' ? 'Creating your account…' : 'Logging in…';
  message.className = 'auth-message';
  try {
    const result = await post(authMode === 'signup' ? '/api/auth/signup' : '/api/auth/login', { email, password });
    if (result.verificationRequired) {
      setAuthMode('login');
      message.textContent = result.message;
      message.classList.add('success');
    } else {
      revealSignedIn(result.user || { email });
    }
  } catch (error) {
    message.textContent = error.message;
    message.classList.add('error');
  } finally {
    button.disabled = false;
  }
});

$('#logoutButton').addEventListener('click', async () => {
  try { await post('/api/auth/logout'); } catch {}
  history = [];
  messagesEl.replaceChildren();
  messagesEl.classList.remove('visible');
  welcomeEl.classList.remove('hidden');
  $('#authPassword').value = '';
  $('#authScreen').classList.remove('hidden');
  setAuthMode('login');
});

$('#chatForm').addEventListener('submit', event => { event.preventDefault(); submit(inputEl.value); });
inputEl.addEventListener('input', resizeInput);
inputEl.addEventListener('keydown', event => {
  if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); $('#chatForm').requestSubmit(); }
});
document.querySelectorAll('.suggestion').forEach(button => button.addEventListener('click', () => submit(button.dataset.prompt)));
$('#connectButton').addEventListener('click', async () => {
  const label = $('#projectStatus');
  label.textContent = 'Connecting…';
  try {
    const result = await post('/api/connect');
    label.textContent = `Connected · ${result.count} tools`;
    $('#connectionDot').classList.add('online');
    toast(`Roblox Studio connected. ${result.count} MCP tools available.`);
  } catch (error) {
    label.textContent = 'Disconnected';
    $('#connectionDot').classList.remove('online');
    toast(error.message);
  }
});
$('#newChat').addEventListener('click', () => {
  if (busy) return;
  history = [];
  waitingApproval = false;
  messagesEl.replaceChildren();
  messagesEl.classList.remove('visible');
  welcomeEl.classList.remove('hidden');
  inputEl.focus();
});
$('#helpButton').addEventListener('click', () => $('#helpDialog').showModal());
$('#closeHelp').addEventListener('click', () => $('#helpDialog').close());
$('#closeHelpAction').addEventListener('click', () => $('#helpDialog').close());
if (window.location.hash) window.history.replaceState(null, '', window.location.pathname + window.location.search);
initializeAuth();
