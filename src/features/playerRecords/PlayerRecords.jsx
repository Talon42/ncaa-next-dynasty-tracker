import { useEffect, useMemo, useState } from "react";
import PageHeader from "../../components/PageHeader";
import { db } from "../../database/db";
import { careerRecordMarks, latestRecordMilestones, schoolRecordBaselineYear, schoolRecordsAvailable } from "../../domain/records/playerRecords";
import { FBS_RECORD_EDITION, FBS_RECORD_SOURCE, fbsRecords, recordMetricLabel } from "../../domain/records/fbsRecordCatalog";
import { compareFbsMark, nationalPlayerMarks } from "../../domain/records/fbsRecordMarks";
import { readRecordArchive } from "../../services/playerRecordService";
import { loadBundledTeamLogoMap, loadTeamLogos } from "../../services/logoService";
import RecordSchool, { RecordSchoolLogo } from "./RecordSchool";
import RecordMilestones, { RecordHolder, useRecordHolderNames } from "./RecordMilestones";

const scopes = [["fbsSeason", "Single season"], ["fbsCareer", "Career"], ["fbsGame", "Individual game"],
  ["school", "School"]];
const playerScopes = { schoolSeason: "fbsSeason", schoolCareer: "fbsCareer", schoolGame: "fbsGame" };
const emptyBook = new Map();
const format = (value) => value.toLocaleString("en-US", { maximumFractionDigits: 1 });

function HistoricalHolder({ holder, historicalLogos }) {
  return <div className="playerRecordHolder">
    <span>{holder.name}</span>
    <div className="kicker playerRecordDetails">
      {holder.school.split(", ").map((name) => <RecordSchool key={name} name={name} historicalLogos={historicalLogos} />)}
      {holder.opponent && <span className="playerRecordOpponent">vs. <RecordSchool name={holder.opponent} historicalLogos={historicalLogos} /></span>}
      <span>{holder.date}</span>
    </div>
  </div>;
}

function DynastyHolder({ holder, names, teams, logos, career }) {
  const school = teams.get(holder.teamId);
  const opponent = teams.get(holder.opponentId);
  return <div className="playerRecordHolder">
    <RecordHolder holder={holder} names={names} />
    <div className="kicker playerRecordDetails">
      <RecordSchool name={school} teamId={holder.teamId} year={holder.seasonYear} logos={logos} />
      {opponent && <span className="playerRecordOpponent">vs. <RecordSchool name={opponent}
        teamId={holder.opponentId} year={holder.seasonYear} logos={logos} /></span>}
      <span>{career ? "Through " : ""}{holder.seasonYear}{holder.game && ` · Week ${holder.game.week}`}</span>
    </div>
  </div>;
}

export default function PlayerRecords({ dynasty }) {
  const [scope, setScope] = useState("fbsSeason");
  const [period, setPeriod] = useState("schoolSeason");
  const [school, setSchool] = useState("");
  const [result, setResult] = useState(null);
  const [historicalLogos, setHistoricalLogos] = useState(emptyBook);
  const id = dynasty?.id;
  const revision = dynasty?.archiveRevision;
  useEffect(() => {
    let active = true;
    loadBundledTeamLogoMap().then((logos) => { if (active) setHistoricalLogos(logos); }).catch(() => {});
    return () => { active = false; };
  }, []);
  useEffect(() => {
    if (!id) return;
    let active = true;
    Promise.all([readRecordArchive(id), db.latestTeamSeasons.where({ dynastyId: id }).toArray(),
      loadTeamLogos(id), db.logoOverrides.where({ dynastyId: id }).toArray(),
    ]).then(([baseline, teams, logos, overrides]) => {
      if (active) setResult({
        id, revision, latestSeasonYear: baseline.latestSeasonYear,
        book: new Map([...careerRecordMarks(baseline.archive), ...nationalPlayerMarks(careerRecordMarks(baseline.national)), ...baseline.gameMarks]),
        logos: new Map([...logos, ...overrides].map(({ tgid, url }) => [String(tgid), url])),
        teams: new Map(teams.map((team) => [String(team.tgid), [team.tdna, team.tmna].filter(Boolean).join(" ")])),
      });
    }).catch(() => { if (active) setResult({ id, revision, error: true }); });
    return () => { active = false; };
  }, [id, revision]);

  const current = result?.id === id && result?.revision === revision ? result : null;
  const book = current?.book ?? emptyBook;
  const teamNames = current?.teams ?? emptyBook;
  const logos = current?.logos ?? emptyBook;
  const showSchoolRecords = schoolRecordsAvailable(dynasty, current?.latestSeasonYear);
  const teams = useMemo(() => [...new Set([...book.values()].filter((mark) => /\/school(?:Season|Game)$/.test(mark.scope))
    .map((mark) => mark.scope.split("/")[0]))].map((key) => [key, teamNames.get(key) || "School unavailable"])
    .sort((a, b) => a[1].localeCompare(b[1])), [book, teamNames]);
  const userSchool = dynasty?.loadedSaveStatus?.userTeamIds?.[0];
  const schoolId = teams.some(([id]) => id === school) ? school
    : teams.some(([id]) => id === String(userSchool)) ? String(userSchool) : teams[0]?.[0] ?? "";
  const activeScope = scope === "school" ? `${schoolId}/${period}` : scope;
  const sourceScope = scope === "school" ? playerScopes[period] : scope;
  const marks = useMemo(() => fbsRecords.filter((seed) => seed.scope === sourceScope).flatMap((seed) => {
    if (activeScope.includes("/") && !showSchoolRecords) return [];
    const candidate = book.get(`${activeScope}:${seed.metric}`);
    if (activeScope.includes("/")) return candidate ? [{ ...seed, state: "archive", mark: candidate, holders: candidate.holders }] : [];
    const state = compareFbsMark(seed, candidate);
    return [{ ...seed, historicalHolders: seed.holders, state, mark: state === "historical" ? null : candidate,
      holders: state === "historical" ? [] : candidate.holders }];
  }), [book, activeScope, sourceScope, showSchoolRecords]);
  const names = useRecordHolderNames(id, marks);
  const schoolBaseline = schoolRecordBaselineYear(dynasty);
  const events = useMemo(() => latestRecordMilestones(dynasty?.playerRecordWatch, {
    schoolAfterYear: schoolBaseline, benchmarkOnly: true,
  }), [dynasty?.playerRecordWatch, schoolBaseline]);
  const groups = [...new Set(marks.map((mark) => mark.group))];

  return <div className="playerRecordsPage">
    <PageHeader category="Statistics" context="FBS record book" title="Player Records" />
    <p className="kicker playerRecordsIntro">
      <a href={FBS_RECORD_SOURCE} target="_blank" rel="noreferrer">NCAA FBS Record Book ({FBS_RECORD_EDITION})</a>
      {" sets the benchmarks. A higher mark replaces it only in the active dynasty."}
    </p>
    {current?.error && <p role="alert">Could not load dynasty stats. Showing the NCAA benchmarks.</p>}
    {id && !current && <p className="kicker" role="status">Checking the dynasty archive…</p>}
    {current && <RecordMilestones events={events} dynastyId={id} teams={teamNames} logos={logos} />}
    <div className="playerRecordsControls">
      <div className="playerStatsSubTabs" role="group" aria-label="Record scope">
        {scopes.map(([key, label]) => <button key={key} type="button"
          className={`playerStatsSubTabBtn${scope === key ? " active" : ""}`} aria-pressed={scope === key} onClick={() => setScope(key)}>{label}</button>)}
      </div>
      {scope === "school" && showSchoolRecords && teams.length > 0 && <div className="playerRecordsFilters">
        <span className="playerRecordSchoolFilter"><RecordSchoolLogo src={logos.get(schoolId)} />
        <select aria-label="School" value={schoolId} onChange={(e) => setSchool(e.target.value)}>
          {teams.map(([key, name]) => <option key={key} value={key}>{name}</option>)}
        </select></span>
        <select aria-label="School record period" value={period} onChange={(e) => setPeriod(e.target.value)}>
          <option value="schoolSeason">Single season</option>
          <option value="schoolCareer">Career</option>
          <option value="schoolGame">Individual game</option>
        </select>
      </div>}
    </div>
    {(scope === "fbsGame" || (scope === "school" && showSchoolRecords && period === "schoolGame")) && <p className="kicker playerRecordsIntro">
      Game comparisons use saved player standouts. Other national marks are historical reference only.
    </p>}
    {scope === "school" && showSchoolRecords && <p className="kicker playerRecordsIntro">School marks use this dynasty’s saved stats, not the school’s real-world history.</p>}
    {scope === "fbsCareer" && <p className="kicker playerRecordsIntro">Dynasty career totals use archived seasons played for FBS schools.</p>}
    {groups.length === 0 ? <p className="kicker">{scope === "school" && !showSchoolRecords && id
      ? "School records start in Year 2. The first season establishes the baseline." : "No matching records in this dynasty yet."}</p> :
      <div className="playerRecordsGrid">
        {groups.map((category) => <section key={category} className="playerRecordsCategory" aria-label={category}>
          <h2>{category}</h2>
          <table className="table">
            <thead><tr><th>Record / holder</th><th className="statCol">Mark</th></tr></thead>
            <tbody>{marks.filter((row) => row.group === category).map((row) => <tr key={row.key}>
              <td>
                <strong>{recordMetricLabel(row.metric)}</strong>
                {(row.state === "historical" || row.state === "tied") && row.historicalHolders.map((holder, i) =>
                  <HistoricalHolder key={i} holder={holder} historicalLogos={historicalLogos} />)}
                {row.holders.map((holder) => <DynastyHolder key={holder.identity} holder={holder} names={names} teams={teamNames} logos={logos}
                  career={scope === "fbsCareer" || (scope === "school" && period === "schoolCareer")} />)}
                {row.state === "beaten" && <span className="playerRecordOrigin">NCAA mark: {format(row.value)} · {
                  row.historicalHolders.map((holder) => holder.name || holder.school).join(", ")
                }</span>}
                {!row.comparable && <span className="playerRecordOrigin">Historical reference</span>}
              </td>
              <td className="statCol playerRecordValue">
                {format(row.mark?.value ?? row.value)}
                {row.state === "beaten" && <span className="playerRecordStatus">Dynasty</span>}
                {row.state === "tied" && <span className="playerRecordStatus">Tied</span>}
              </td>
            </tr>)}</tbody>
          </table>
        </section>)}
      </div>}
  </div>;
}
