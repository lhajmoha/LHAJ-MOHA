(function () {
  const endpoint = "https://YOUR-VERCEL-PROJECT.vercel.app/api/notify";

  const key = "notified_" + window.location.pathname;
  if (sessionStorage.getItem(key)) return;
  sessionStorage.setItem(key, "1");

  fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      page: window.location.pathname + window.location.search
    }),
    keepalive: true
  }).catch(() => {});
})();
