// Match the NCAA DB Editor's Coach Editor: CCYR is zero-based and CCFY
// counts the seasons after the current one. The persisted names are legacy.
// An all-zero pair also occurs on coaches without a tracked contract.
export function coachContract({ tgid, contractYear, contractLength } = {}) {
  if (String(tgid) === "511" ||
      !Number.isInteger(contractYear) || !Number.isInteger(contractLength) ||
      contractYear < 0 || contractLength < 0 || (contractYear === 0 && contractLength === 0)) return null;
  const year = contractYear + 1;
  return { year, totalYears: year + contractLength };
}
