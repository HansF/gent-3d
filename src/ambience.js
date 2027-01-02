// The supplied loops start only from a user gesture and never follow a shared URL.
const button = document.getElementById("sound");
const bed = new Audio(),
  bell = new Audio();
bed.loop = true;
bed.volume = 0.44;
bell.volume = 0.25;
let enabled = false,
  current = -1,
  lastBell = -60;
function silence() {
  for (const a of [bed, bell]) a.pause();
}
function play() {
  if (!enabled || document.hidden || current < 0) return;
  bed.play().catch((e) => {
    if (e.name !== "AbortError") {
      mute();
      button.title = "Geluid niet beschikbaar";
    }
  });
}
export function mute() {
  enabled = false;
  silence();
  button.setAttribute("aria-pressed", "false");
  button.title = "Geluid aan";
}
button.onclick = () => {
  if (enabled) return mute();
  enabled = true;
  button.title = "Geluid uit";
  button.setAttribute("aria-pressed", "true");
  play();
};
document.addEventListener("visibilitychange", () =>
  document.hidden ? silence() : play(),
);
export function soundtrack(i) {
  if (i === current) return;
  silence();
  current = i;
  bed.preload = "none";
  bed.src =
    "gent/" +
    ["Cafe", "Kanaal", "Markt", "Park", "Station", "Rondvaart"][i] +
    ".mp3";
  play();
}
export function tramBell(t) {
  if (enabled && current === 0 && t - lastBell > 37) {
    lastBell = t;
    bell.src = "gent/Trambel.mp3";
    bell.play().catch(() => {});
  }
}
