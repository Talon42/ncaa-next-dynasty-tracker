const RVRP_WRAP_HUNDREDTHS = 32768;
// Scores below 100 points are excluded from the peer fit because they may already
// be wrapped. Detection also requires a full cohort and multiple independent checks.
const MIN_TRAINING_SCORE_HUNDREDTHS = 10000;

function scoreFeatures(row) {
  return [
    1,
    Number(row.totalCommitments),
    Number(row.threeStarCommitments),
    Number(row.fourStarCommitments),
    Number(row.fiveStarCommitments),
    Number(row.classAverageHundredths) / 100,
  ];
}

function median(values) {
  const ordered = [...values].sort((a, b) => a - b);
  const middle = Math.floor(ordered.length / 2);
  return ordered.length % 2 ? ordered[middle] : (ordered[middle - 1] + ordered[middle]) / 2;
}

function fitExpectedScore(rows) {
  const training = rows.filter((row) => Number.isSafeInteger(row.originalRecruitingPointsHundredths)
    && row.originalRecruitingPointsHundredths >= MIN_TRAINING_SCORE_HUNDREDTHS);
  if (training.length < 30) return null;

  const vectors = training.map(scoreFeatures);
  const scores = training.map((row) => row.originalRecruitingPointsHundredths / 100);
  const width = vectors[0].length;
  const matrix = Array.from({ length: width }, (_, rowIndex) => [
    ...Array.from({ length: width }, (_, columnIndex) =>
      vectors.reduce((sum, vector) => sum + vector[rowIndex] * vector[columnIndex], 0)),
    vectors.reduce((sum, vector, index) => sum + vector[rowIndex] * scores[index], 0),
  ]);

  for (let column = 0; column < width; column += 1) {
    let pivot = column;
    for (let row = column + 1; row < width; row += 1) {
      if (Math.abs(matrix[row][column]) > Math.abs(matrix[pivot][column])) pivot = row;
    }
    if (Math.abs(matrix[pivot][column]) < 1e-8) return null;
    [matrix[column], matrix[pivot]] = [matrix[pivot], matrix[column]];
    const divisor = matrix[column][column];
    for (let index = column; index <= width; index += 1) matrix[column][index] /= divisor;
    for (let row = 0; row < width; row += 1) {
      if (row === column) continue;
      const factor = matrix[row][column];
      for (let index = column; index <= width; index += 1) {
        matrix[row][index] -= factor * matrix[column][index];
      }
    }
  }

  const coefficients = matrix.map((row) => row[width]);
  const expected = (row) => scoreFeatures(row).reduce((sum, value, index) => sum + value * coefficients[index], 0);
  const residuals = training.map((row) => row.originalRecruitingPointsHundredths / 100 - expected(row));
  const residualMedian = median(residuals);
  const robustSpread = Math.max(1, median(residuals.map((value) => Math.abs(value - residualMedian))) * 1.4826);
  return { expected, robustSpread };
}

// RVRP stores points in hundredths in a 15-bit unsigned field. The model is only a
// conservative overflow detector; the corrected score is always the original value
// plus one exact wrap interval, never a recalculated recruiting score.
export function correctRecruitingClassScores(rows) {
  const prepared = rows.map((row) => ({
    ...row,
    originalRecruitingPointsHundredths: row.originalRecruitingPointsHundredths
      ?? row.recruitingPointsHundredths,
  }));
  const model = fitExpectedScore(prepared);

  return prepared.map((row) => {
    const original = row.originalRecruitingPointsHundredths;
    const rawScore = original / 100;
    const expectedScore = model?.expected(row);
    const correctedScore = rawScore + RVRP_WRAP_HUNDREDTHS / 100;
    const tolerance = model ? Math.max(25, model.robustSpread * 3.5) : 0;
    const overflowCorrected = Boolean(model
      && expectedScore >= RVRP_WRAP_HUNDREDTHS / 100
      && rawScore < expectedScore - Math.max(80, model.robustSpread * 8)
      && Math.abs(correctedScore - expectedScore) <= tolerance);

    return {
      ...row,
      originalRecruitingPointsHundredths: original,
      recruitingPointsHundredths: original + (overflowCorrected ? RVRP_WRAP_HUNDREDTHS : 0),
      overflowCorrected,
    };
  });
}
