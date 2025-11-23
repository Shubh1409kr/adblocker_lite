// background.js

// Storage keys
const STORAGE_KEY = 'domain_permissions';

// Helper to get domain from URL
function getDomain(url) {
  try {
    const u = new URL(url);
    if (u.protocol === 'file:') return 'Local File';
    return u.hostname;
  } catch (e) {
    return null;
  }
}

// Listen for messages from content script
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  console.log('PAB Background: Message received', request);
  if (request.type === 'CHECK_PERMISSION') {
    handleCheckPermission(request, sender, sendResponse);
    return true; // Will respond asynchronously
  } else if (request.type === 'SET_PERMISSION') {
    handleSetPermission(request, sender, sendResponse);
    return true;
  }
});

async function handleCheckPermission(request, sender, sendResponse) {
  const url = sender.tab ? sender.tab.url : request.url;
  const domain = getDomain(url);
  console.log('PAB Background: Checking permission for', domain);

  if (!domain) {
    console.log('PAB Background: No domain found, ALLOW');
    sendResponse({ action: 'ALLOW' }); // Cannot block if no domain
    return;
  }

  const data = await chrome.storage.local.get(STORAGE_KEY);
  const permissions = data[STORAGE_KEY] || {};
  const permission = permissions[domain];
  console.log('PAB Background: Permission found:', permission);

  // Default is to ASK if not set
  if (permission === 'ALLOW') {
    sendResponse({ action: 'ALLOW' });
  } else if (permission === 'BLOCK') {
    sendResponse({ action: 'BLOCK' });
  } else {
    sendResponse({ action: 'ASK' });
  }
}

async function handleSetPermission(request, sender, sendResponse) {
  const url = sender.tab ? sender.tab.url : request.url;
  const domain = getDomain(url);
  const { action } = request; // 'ALLOW', 'BLOCK', 'ALLOW_ONCE'

  if (!domain) return;

  if (action === 'ALLOW_ONCE') {
    // For allow once, we don't save to persistent storage for the domain,
    // but we might need to tell the content script it's okay this time.
    // Actually, the content script handles the "this time" action by just proceeding.
    // We don't need to save anything.
    sendResponse({ success: true });
    return;
  }

  const data = await chrome.storage.local.get(STORAGE_KEY);
  const permissions = data[STORAGE_KEY] || {};

  permissions[domain] = action;

  await chrome.storage.local.set({ [STORAGE_KEY]: permissions });
  sendResponse({ success: true });
}
