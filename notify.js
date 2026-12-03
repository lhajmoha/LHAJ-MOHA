(function () {
  fetch("https://lhajmoha.vercel.app/api/notify", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      page: window.location.pathname
    })
  }).catch(() => {});
})();
