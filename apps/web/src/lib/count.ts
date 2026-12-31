/** Adds one to a tally on our own server: no cookies, no address, nothing about the song. */
export const count = (event: string) => {
  if (import.meta.env.DEV) return;
  navigator.sendBeacon?.(`/count/${event}`);
};

export const countVisit = () => {
  if (sessionStorage.getItem("counted")) return;
  sessionStorage.setItem("counted", "yes");
  const from = document.referrer ? new URL(document.referrer).hostname : "";
  const outside = from && from !== location.hostname ? `/${from}` : "";
  count(`visit${outside}`);
};
