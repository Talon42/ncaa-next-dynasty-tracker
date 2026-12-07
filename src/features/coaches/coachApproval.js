export function approvalLabel(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return { text: "-", color: "inherit" };
  if (n <= 5) return { text: "Danger", color: "#c53b3b" };
  if (n <= 25) return { text: "Hot Seat", color: "#d77b2f" };
  if (n <= 49) return { text: "Warm", color: "#d8a118" };
  return { text: "Secure", color: "#2f9b4f" };
}
