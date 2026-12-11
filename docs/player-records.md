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

The first accepted refresh establishes a benchmark, not a list of broken
records. Later accepted snapshots store strictly higher marks for the dynasty
and user school(s), scoped to the edition where first observed. There is no
claim about the actual game or date of a record, including when weeks were
skipped. Repeated imports do not duplicate entries, and an already announced
holder's continuing gains do not create a new story every week. Season-final
entries remain visible through later editions of that season but cannot carry
into a new preseason. Historical repairs reset the comparison benchmark without
rewriting already observed milestones. Record watch data lives with the dynasty
record in IndexedDB and travels with its backup.

## FBS benchmarks and school marks

The national views start with the NCAA's [2026 FBS record book](https://s3.amazonaws.com/fs.ncaa.org/Docs/stats/football_records/FBS.pdf), the edition linked from the NCAA statistics page as of December 2026. The catalog keeps each source page and historical ties. A strictly higher archived FBS mark displaces the benchmark for that dynasty, and the historical mark remains visible for comparison. Equal marks share the display with the official holder. The catalogue is not rewritten, and dynasties cannot affect each other's results.

Individual game comparisons use only saved, decoded passing/rushing/receiving standout fields, with no inference from season totals or mixed passing/rushing touchdowns. Missing game fields and team single-game yardage are reference-only. School views use the dynasty archive, including comparable saved single-game marks where available. Team season wins and points come from completed schedules; passing and total offense come from TSSE. The points benchmark uses the maximum of the NCAA's published game-count categories and the combined score is the maximum of the regulation and overtime categories. The wins benchmark uses the NCAA's modern era. Older saves that predate stored team type use the archived conference classification.
