const STORAGE_KEY = 'domain_permissions';

async function loadPermissions() {
    const data = await chrome.storage.local.get(STORAGE_KEY);
    const permissions = data[STORAGE_KEY] || {};
    const container = document.getElementById('list-container');
    const emptyMsg = document.getElementById('empty-msg');

    container.innerHTML = '';

    const domains = Object.keys(permissions);

    if (domains.length === 0) {
        container.appendChild(emptyMsg);
        emptyMsg.style.display = 'block';
        return;
    }

    emptyMsg.style.display = 'none';

    domains.forEach(domain => {
        const status = permissions[domain];
        const item = document.createElement('div');
        item.className = 'domain-item';

        item.innerHTML = `
            <div class="domain-info">
                <span class="domain-name">${domain}</span>
                <span class="domain-status status-${status.toLowerCase()}">${status}</span>
            </div>
            <div class="actions">
                <button class="btn-toggle" data-domain="${domain}" data-status="${status}">
                    Switch to ${status === 'ALLOW' ? 'BLOCK' : 'ALLOW'}
                </button>
                <button class="btn-remove" data-domain="${domain}">Remove</button>
            </div>
        `;

        container.appendChild(item);
    });

    // Add event listeners
    document.querySelectorAll('.btn-remove').forEach(btn => {
        btn.onclick = async (e) => {
            const domain = e.target.dataset.domain;
            await removePermission(domain);
            loadPermissions();
        };
    });

    document.querySelectorAll('.btn-toggle').forEach(btn => {
        btn.onclick = async (e) => {
            const domain = e.target.dataset.domain;
            const currentStatus = e.target.dataset.status;
            const newStatus = currentStatus === 'ALLOW' ? 'BLOCK' : 'ALLOW';
            await updatePermission(domain, newStatus);
            loadPermissions();
        };
    });
}

async function removePermission(domain) {
    const data = await chrome.storage.local.get(STORAGE_KEY);
    const permissions = data[STORAGE_KEY] || {};
    delete permissions[domain];
    await chrome.storage.local.set({ [STORAGE_KEY]: permissions });
}

async function updatePermission(domain, status) {
    const data = await chrome.storage.local.get(STORAGE_KEY);
    const permissions = data[STORAGE_KEY] || {};
    permissions[domain] = status;
    await chrome.storage.local.set({ [STORAGE_KEY]: permissions });
}

document.addEventListener('DOMContentLoaded', loadPermissions);
