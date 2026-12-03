(function () {
  if (sessionStorage.getItem("visit_notified")) return;
  sessionStorage.setItem("visit_notified", "1");

  fetch("https://lhajmoha.vercel.app/api/notify", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      page: window.location.pathname
    })
  }).catch(() => {});
})();
