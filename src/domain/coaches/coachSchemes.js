export const PLAYBOOK_LABELS = {
  136: "Ace",
  137: "Air Raid",
  138: "Balanced Pass",
  139: "Balanced Run",
  140: "Classic Option",
  141: "Flexbone",
  142: "Flexible Shoot",
  143: "I Option",
  144: "Multi Option",
  145: "Multiple",
  146: "One Back",
  147: "Pass Heavy",
  148: "Pro",
  149: "Pro Dawg",
  150: "Run 'N' Gun",
  151: "Run 'N' Shoot",
  152: "Spread",
  153: "Spread Ace",
  154: "Spread I",
  155: "Spread Option",
  156: "Spread Pro",
  157: "Veer 'N' Shoot",
  158: "West Coast",
  159: "Pistol",
  160: "Pistol Option",
  161: "GoGo Offense",
  162: "SpreadBone",
};

export const BASE_DEFENSE_LABELS = {
  0: "3-4",
  1: "3-3-5 Stack",
  2: "4-2-5",
  3: "4-3",
  4: "4-4",
};

export const OFFENSE_TYPE_LABELS = {
  0: "Option Run",
  1: "Spread",
  2: "Balanced",
  3: "Flexbone",
  4: "West Coast",
};

export function resolveCoachLabel(map, value) {
  if (value == null || value === "") return "-";
  const n = Number(value);
  if (!Number.isFinite(n)) return "-";
  return map[n] || `Unknown (${n})`;
}
