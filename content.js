// content.js

let isPromptOpen = false;

// Helper to create the UI
function createPrompt(url, onChoice) {
  if (isPromptOpen) return;
  isPromptOpen = true;

  const domain = new URL(url).hostname;

  const overlay = document.createElement('div');
  overlay.id = 'pab-overlay';

  // Shadow DOM to isolate styles
  const shadow = overlay.attachShadow({ mode: 'closed' });

  const style = document.createElement('style');
  style.textContent = `
    :host {
      all: initial;
      position: fixed;
      top: 0;
      left: 0;
      width: 100vw;
      height: 100vh;
      background: rgba(0, 0, 0, 0.7);
      z-index: 2147483647; /* Max z-index */
      display: flex;
      justify-content: center;
      align-items: center;
      font-family: system-ui, -apple-system, sans-serif;
    }
    .container {
      background: white;
      padding: 24px;
      border-radius: 12px;
      box-shadow: 0 10px 25px rgba(0,0,0,0.2);
      max-width: 400px;
      width: 90%;
      text-align: center;
    }
    h2 {
      margin-top: 0;
      color: #333;
      font-size: 18px;
    }
    p {
      color: #666;
      margin-bottom: 20px;
      line-height: 1.5;
    }
    .buttons {
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    button {
      padding: 10px 16px;
      border: none;
      border-radius: 6px;
      cursor: pointer;
      font-weight: 600;
      font-size: 14px;
      transition: background 0.2s;
    }
    .btn-allow {
      background: #10b981;
      color: white;
    }
    .btn-allow:hover { background: #059669; }
    
    .btn-once {
      background: #3b82f6;
      color: white;
    }
    .btn-once:hover { background: #2563eb; }
    
    .btn-block {
      background: #ef4444;
      color: white;
    }
    .btn-block:hover { background: #dc2626; }
  `;

  const container = document.createElement('div');
  container.className = 'container';

  container.innerHTML = `
    <h2>Popup Blocked</h2>
    <p>The website <strong>${domain}</strong> is trying to open a new tab or window.</p>
    <div class="buttons">
      <button class="btn-allow" id="allow">Allow Always</button>
      <button class="btn-once" id="once">Allow Once</button>
      <button class="btn-block" id="block">Block Always</button>
    </div>
  `;

  shadow.appendChild(style);
  shadow.appendChild(container);
  document.body.appendChild(overlay);

  const close = () => {
    overlay.remove();
    isPromptOpen = false;
  };

  shadow.getElementById('allow').onclick = () => {
    onChoice('ALLOW');
    close();
  };
  shadow.getElementById('once').onclick = () => {
    onChoice('ALLOW_ONCE');
    close();
  };
  shadow.getElementById('block').onclick = () => {
    onChoice('BLOCK');
    close();
  };
}

// Intercept window.open
function injectScript() {
  try {
    const script = document.createElement('script');
    script.src = chrome.runtime.getURL('inject.js');
    script.onload = function () {
      this.remove();
    };
    (document.head || document.documentElement).appendChild(script);
  } catch (e) {
    console.error('PAB: Failed to inject script', e);
  }
}

injectScript();

// Sync permission to inject.js
function syncPermission() {
  chrome.runtime.sendMessage({ type: 'CHECK_PERMISSION', url: window.location.href }, (response) => {
    console.log('PAB Content: Syncing permission', response);
    if (response && response.action) {
      window.postMessage({
        type: 'PAB_SET_PERMISSION_CACHE',
        permission: response.action
      }, '*');
    }
  });
}

// Initial sync
syncPermission();

window.addEventListener('PAB_WINDOW_OPEN', async (e) => {
  console.log('PAB Content: PAB_WINDOW_OPEN event received', e.detail);
  const { url, target, features } = e.detail;
  const fullUrl = new URL(url, window.location.href).href;

  console.log('PAB Content: Sending CHECK_PERMISSION for', fullUrl);
  chrome.runtime.sendMessage({ type: 'CHECK_PERMISSION', url: fullUrl }, (response) => {
    console.log('PAB Content: Received response', response);
    if (chrome.runtime.lastError) {
      console.error('PAB Content: Runtime error:', chrome.runtime.lastError);
      return;
    }

    if (response.action === 'ALLOW') {
      console.log('PAB Content: Action is ALLOW, opening window');
      window.open(fullUrl, target, features);
    } else if (response.action === 'ASK') {
      console.log('PAB Content: Action is ASK, creating prompt');
      createPrompt(window.location.href, (choice) => {
        console.log('PAB Content: User choice', choice);
        if (choice === 'ALLOW' || choice === 'ALLOW_ONCE') {
          window.open(fullUrl, target, features);

          if (choice === 'ALLOW') {
            chrome.runtime.sendMessage({
              type: 'SET_PERMISSION',
              action: 'ALLOW',
              url: window.location.href
            }, () => {
              syncPermission(); // Update cache
            });
          }
        } else if (choice === 'BLOCK') {
          chrome.runtime.sendMessage({
            type: 'SET_PERMISSION',
            action: 'BLOCK',
            url: window.location.href
          });
        }
      });
    }
  });
});

// Also handle clicks on links with target="_blank"
document.addEventListener('click', (e) => {
  const link = e.target.closest('a');
  if (link && link.target === '_blank') {
    // Similar logic.
    // We can prevent default, check permission, then open.
    e.preventDefault();
    e.stopPropagation();

    const url = link.href;

    chrome.runtime.sendMessage({ type: 'CHECK_PERMISSION', url: window.location.href }, (response) => {
      if (response.action === 'ALLOW') {
        window.open(url, '_blank');
      } else if (response.action === 'BLOCK') {
        // Do nothing
      } else {
        createPrompt(window.location.href, (choice) => {
          if (choice === 'ALLOW' || choice === 'ALLOW_ONCE') {
            window.open(url, '_blank');
            if (choice === 'ALLOW') {
              chrome.runtime.sendMessage({
                type: 'SET_PERMISSION',
                action: 'ALLOW',
                url: window.location.href
              });
            }
          } else if (choice === 'BLOCK') {
            chrome.runtime.sendMessage({
              type: 'SET_PERMISSION',
              action: 'BLOCK',
              url: window.location.href
            });
          }
        });
      }
    });
  }
}, true); // Capture phase
