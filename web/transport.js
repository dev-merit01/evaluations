window.Transport = (() => {
  let revision = 0;
  async function call(path, options) {
    const res = await fetch(path, options),
      data = await res.json();
    if (!res.ok) throw Error(data.error || "Unable to complete the request.");
    revision = data.revision;
    return data;
  }
  return {
    load: () => call("api/state"),
    command: (action, data, key) =>
      call("api/command", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-CSRFToken": decodeURIComponent(
            (document.cookie.match(/(?:^|; )csrftoken=([^;]+)/) || [])[1] || "",
          ),
        },
        body: JSON.stringify({ action, data, key, revision }),
      }),
  };
})();
