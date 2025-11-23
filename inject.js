// inject.js
(function () {
  console.log('PAB: inject.js loaded');

  let cachedPermission = 'ASK'; // Default

  // Listen for permission updates from content script
  window.addEventListener('message', (event) => {
    if (event.data && event.data.type === 'PAB_SET_PERMISSION_CACHE') {
      console.log('PAB Inject: Cache updated', event.data.permission);
      cachedPermission = event.data.permission;
    }
  });

  // Store the original window.open
  const originalOpen = window.open;

  // Override window.open
  window.open = function (url, target, features) {
    console.log('PAB: window.open intercepted', { url, target, features, cachedPermission });

    if (cachedPermission === 'ALLOW') {
      console.log('PAB: Permission is ALLOW, bypassing interception');
      return originalOpen.apply(window, arguments);
    }

    // Dispatch event to content script
    const event = new CustomEvent('PAB_WINDOW_OPEN', {
      detail: { url, target, features }
    });
    window.dispatchEvent(event);
    console.log('PAB: PAB_WINDOW_OPEN event dispatched');

    // Return null to simulate a blocked popup (standard browser behavior)
    return null;
  };

  console.log('PAB: window.open overridden');
})();
