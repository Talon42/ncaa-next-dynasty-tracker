# Player Records data source

This is an archive record book, not NCAA NEXT's built-in historical record book.
The dynasty fixtures contain player season totals in PSOF, PSDE, PSKI, PSKP and
PSOL. PSRN and PSRC store player/stat-type ranks, not past holders or mark
values; PSRN resets at preseason. Antdroid documented NCAA 06's built-in
record entries in the separate SETTINGS save:
https://forums.operationsports.com/forums/forum/football/ea-sports-college-football-and-ncaa-football/ncaa-football-rosters/796990-guide-modding-editing-and-porting-psp-ps2-ncaa/page25#post22018062

The tracker uses its validated player-season archive for single-season bests
and sums additive career metrics by permanent player UID, including separate
school career totals. Historic baseline aggregation reads one archived season
at a time and is reused during weekly refreshes; historic repair, rollover and
backup restoration invalidate the baseline.

Year 1 is the school baseline: the School view shows no marks, and its
milestones are not announced even after the final game. Once the dynasty reaches
Year 2, school views include their archived first-season marks. Weekly Home
milestones show verified NCAA benchmark breaks and later school marks in the
edition where first observed. Reimports do not duplicate stories, and final
entries do not carry into the next preseason. The record watch travels with the
dynasty backup.

## FBS benchmarks and school marks

The national views start with the NCAA's [2026 FBS record book](https://s3.amazonaws.com/fs.ncaa.org/Docs/stats/football_records/FBS.pdf), the edition linked from the NCAA statistics page as of December 2026. The catalog keeps each source page and historical ties. A strictly higher archived FBS mark displaces the benchmark for that dynasty, and the historical mark remains visible for comparison. Equal marks share the display with the official holder. The catalogue is not rewritten, and dynasties cannot affect each other's results.

Individual game comparisons use only saved passing, rushing and receiving
standout fields; there is no inference from season totals or mixed passing and
rushing touchdowns. Unverifiable per-game marks are historical references.
School records do not represent pre-dynasty history. Team-level stat records are
not included. Older saves without a stored team type use the archived conference
classification.
