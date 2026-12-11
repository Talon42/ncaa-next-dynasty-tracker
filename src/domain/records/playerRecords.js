export const recordMetrics = [
  ["passYds", "Passing yards", "Offense"],
  ["passTd", "Passing touchdowns", "Offense"],
  ["rushYds", "Rushing yards", "Offense"],
  ["rushTd", "Rushing touchdowns", "Offense"],
  ["recvCat", "Receptions", "Offense"],
  ["recvYds", "Receiving yards", "Offense"],
  ["recvTd", "Receiving touchdowns", "Offense"],
  ["defTkl", "Tackles", "Defense"],
  ["defTfl", "Tackles for loss", "Defense"],
  ["defSack", "Sacks", "Defense"],
  ["defInt", "Interceptions", "Defense"],
  ["defFF", "Forced fumbles", "Defense"],
  ["fgm", "Field goals made", "Special teams"],
  ["krYds", "Kick return yards", "Special teams"],
  ["prYds", "Punt return yards", "Special teams"],
];

function metricValues(row) {
  return recordMetrics.map(([field]) => Number.isFinite(row[field]) ? row[field] : 0);
}

function addTotals(map, key, values, holder) {
  const entry = map.get(key);
  map.set(key, entry ? {
    holder: entry.holder.seasonYear > holder.seasonYear ? entry.holder : holder,
    values: entry.values.map((value, index) => value + values[index]),
  } : { values, holder });
}

function consider(marks, scope, values, holder) {
  const identity = scope.endsWith("Career") || scope === "career"
    ? holder.playerUid : `${holder.playerUid}:${holder.seasonYear}`;
  values.forEach((value, index) => {
    if (value <= 0) return;
    const metric = recordMetrics[index][0];
    const key = `${scope}:${metric}`;
    const existing = marks.get(key);
    if (!existing || value > existing.value) {
      marks.set(key, { key, scope, metric, value, holders: [{ ...holder, identity }] });
    } else if (value === existing.value && !existing.holders.some((row) => row.identity === identity)) {
      marks.set(key, { ...existing, holders: [...existing.holders, { ...holder, identity }] });
    }
  });
}

export function createRecordBaseline({ includeSchools = true } = {}) {
  return { seasons: new Map(), careers: new Map(), schoolCareers: new Map(), includeSchools };
}

export function addRecordSeason(baseline, rows) {
  for (const row of rows) {
    if (!row.playerUid || !row.tgid || String(row.tgid) === "511" || !Number.isInteger(row.seasonYear)) continue;
    const values = metricValues(row);
    if (!values.some(Boolean)) continue;
    const holder = { playerUid: String(row.playerUid), teamId: String(row.tgid), seasonYear: row.seasonYear };
    consider(baseline.seasons, "season", values, holder);
    addTotals(baseline.careers, holder.playerUid, values, holder);
    if (baseline.includeSchools) {
      consider(baseline.seasons, `${holder.teamId}/schoolSeason`, values, holder);
      addTotals(baseline.schoolCareers, JSON.stringify([holder.teamId, holder.playerUid]), values, holder);
    }
  }
  return baseline;
}

export function careerRecordMarks(baseline) {
  const marks = new Map(baseline.seasons);
  for (const { values, holder } of baseline.careers.values()) consider(marks, "career", values, holder);
  for (const { values, holder } of baseline.schoolCareers.values()) consider(marks, `${holder.teamId}/schoolCareer`, values, holder);
  return marks;
}

// Updating the live season touches only current players; the archived baseline is reusable.
export function currentRecordMarks(historical, currentRows) {
  const known = historical.marks ?? careerRecordMarks(historical);
  const current = addRecordSeason(createRecordBaseline({ includeSchools: historical.includeSchools }), currentRows);
  const combined = new Map(known);
  for (const [key, mark] of current.seasons) {
    const old = combined.get(key);
    if (!old || mark.value > old.value) combined.set(key, mark);
    else if (mark.value === old.value) combined.set(key, { ...old, holders: [...old.holders, ...mark.holders] });
  }
  for (const [key, { values, holder }] of current.careers) {
    const prior = historical.careers.get(key)?.values;
    consider(combined, "career", prior ? values.map((value, i) => value + prior[i]) : values, holder);
  }
  for (const [key, { values, holder }] of current.schoolCareers) {
    const prior = historical.schoolCareers.get(key)?.values;
    consider(combined, `${holder.teamId}/schoolCareer`, prior ? values.map((value, i) => value + prior[i]) : values, holder);
  }
  return combined;
}

export function watchPlayerRecords(previous, marks, { seasonYear, week, final, teamIds, benchmarks = new Map() }) {
  const schoolIds = new Set(teamIds?.map(String));
  const selected = Object.fromEntries([...marks].filter(([, mark]) => !mark.scope.includes("/") ||
    schoolIds.has(mark.scope.split("/")[0])).map(([key, mark]) => [key, { value: mark.value, holders: mark.holders }]));
  if (previous && (seasonYear < previous.seasonYear || (seasonYear === previous.seasonYear && week < previous.week))) return previous;

  const sameYear = previous?.seasonYear === seasonYear;
  const editions = { ...previous?.editions };
  const priorEvents = sameYear ? editions[seasonYear] ?? {} : {};
  const current = new Map((priorEvents[week] ?? []).map((row) => [row.key, row]));
  const announced = new Map();
  for (const eventList of Object.values(priorEvents)) {
    for (const event of eventList) {
      const identities = announced.get(event.key) ?? new Set();
      for (const holder of event.holders) identities.add(holder.identity);
      announced.set(event.key, identities);
    }
  }
  if (week > 0) {
    for (const [key, mark] of Object.entries(selected)) {
      const recorded = previous?.marks?.[key] ?? benchmarks.get(key);
      if (!recorded || mark.value <= recorded.value) continue;
      const existing = current.get(key);
      const holders = mark.holders.filter((holder) => holder.seasonYear === seasonYear);
      if (!holders.length) continue;
      if (!existing && holders.every((holder) => announced.get(key)?.has(holder.identity))) continue;
      current.set(key, {
        key, scope: marks.get(key).scope, metric: marks.get(key).metric, value: mark.value, holders,
        previousValue: existing?.previousValue ?? recorded.value,
        afterWeek: existing?.afterWeek ?? (sameYear && previous.week < week ? previous.week : null),
        final: Boolean(final || existing?.final), seasonYear, week,
      });
    }
  }
  // If a final save repeats the same edition, carry the existing announcements through the offseason.
  if (current.size) editions[seasonYear] = { ...priorEvents, [week]: [...current.values()].map((event) =>
    final && !event.final ? { ...event, final: true } : event) };
  // A dropped or edited stat is not a new record, and should not lower the bar on the next refresh.
  for (const [key, mark] of Object.entries(previous?.marks ?? {})) {
    if (selected[key] && mark.value > selected[key].value) selected[key] = mark;
  }
  return { seasonYear, week, marks: selected, editions };
}

export function recordsForEdition(watch, seasonYear, week) {
  const editions = watch?.editions?.[seasonYear] ?? {};
  return Object.entries(editions).flatMap(([at, events]) => Number(at) === week
    ? events : Number(at) < week ? events.filter((event) => event.final) : []);
}

export function latestRecordMilestones(watch) {
  const year = Math.max(...Object.keys(watch?.editions ?? {}).map(Number));
  const editions = watch?.editions?.[year];
  if (!editions) return [];
  return editions[Math.max(...Object.keys(editions).map(Number))] ?? [];
}
