import { demos } from "/registry.js";

const demoSelect = document.querySelector("#demo-select");
const themeSelect = document.querySelector("#theme-select");
const viewportSelect = document.querySelector("#viewport-select");
const frame = document.querySelector("#preview");
const stage = document.querySelector(".eval-stage");
const storageKey = "ncaa-ui-evaluation";
const read = () => { try { return JSON.parse(localStorage.getItem(storageKey)) || {}; } catch { return {}; } };
const saved = read();
let active = demos.some((demo) => demo.id === saved.demo) ? saved.demo : "original";
let theme = saved.theme === "dark" ? "dark" : "light";
let viewport = saved.viewport === "narrow" ? "narrow" : "desktop";

for (const demo of demos) demoSelect.add(new Option(demo.label, demo.id));

function save() { localStorage.setItem(storageKey, JSON.stringify({ ...read(), demo: active, theme, viewport })); }
function selectDemo(id) {
  const demo = demos.find((entry) => entry.id === id) || demos[0];
  active = demo.id;
  demoSelect.value = active;
  themeSelect.disabled = !demo.themes.includes(theme);
  if (themeSelect.disabled) theme = demo.themes[0];
  themeSelect.value = theme;
  const params = new URLSearchParams({ theme });
  const filters = read().filters;
  if (filters) params.set("filters", JSON.stringify(filters));
  frame.src = `${demo.entry}?${params}`;
  save();
}
demoSelect.addEventListener("change", () => selectDemo(demoSelect.value));
themeSelect.addEventListener("change", () => { theme = themeSelect.value; selectDemo(active); });
viewportSelect.addEventListener("change", () => { viewport = viewportSelect.value; stage.classList.toggle("is-narrow", viewport === "narrow"); save(); });
document.querySelector("#reset-button").addEventListener("click", () => {
  localStorage.removeItem(storageKey);
  theme = "light"; viewport = "desktop"; viewportSelect.value = viewport;
  stage.classList.remove("is-narrow");
  selectDemo(active);
});
window.addEventListener("message", (event) => {
  if (event.origin !== location.origin || event.source !== frame.contentWindow) return;
  if (event.data?.type === "filters") { localStorage.setItem(storageKey, JSON.stringify({ ...read(), filters: event.data.value })); }
});
viewportSelect.value = viewport;
stage.classList.toggle("is-narrow", viewport === "narrow");
selectDemo(active);
