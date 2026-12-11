// Values are in display order, with equal values adjacent. Missing values
// occupy no rank, and the first displayed row of a tie is the only label.
export function competitionRankLabels(values, bestFirst = true) {
  const labels = Array(values.length).fill("");
  const rankedCount = values.filter((value) => value != null).length;
  let ranked = 0;
  for (let first = 0; first < values.length;) {
    const value = values[first];
    if (value == null) {
      first++;
      continue;
    }
    let end = first + 1;
    while (end < values.length && values[end] === value) end++;
    const groupSize = end - first;
    labels[first] = bestFirst ? ranked + 1 : rankedCount - ranked - groupSize + 1;
    ranked += groupSize;
    first = end;
  }
  return labels;
}
