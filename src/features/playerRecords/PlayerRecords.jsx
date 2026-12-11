import { useEffect, useMemo, useState } from "react";
import PageHeader from "../../components/PageHeader";
import ProfileLink from "../../components/football/ProfileLink";
import { db } from "../../database/db";
import { careerRecordMarks, latestRecordMilestones } from "../../domain/records/playerRecords";
import { FBS_RECORD_EDITION, FBS_RECORD_SOURCE, fbsRecords, recordMetricLabel } from "../../domain/records/fbsRecordCatalog";
import { compareFbsMark, nationalPlayerMarks } from "../../domain/records/fbsRecordMarks";
import { readRecordArchive } from "../../services/playerRecordService";
import RecordMilestones, { RecordHolder, useRecordHolderNames } from "./RecordMilestones";

const scopes = [["fbsSeason", "Single season"], ["fbsCareer", "Career"], ["fbsGame", "Individual game"],
  ["fbsTeam", "Team"], ["school", "School"]];
const playerScopes = { schoolSeason: "fbsSeason", schoolCareer: "fbsCareer", schoolGame: "fbsGame" };
const emptyBook = new Map();
const format = (value) => value.toLocaleString("en-US", { maximumFractionDigits: 1 });

function historicalDetails(holder) {
  return [holder.school, holder.opponent ? `vs. ${holder.opponent}` : null, holder.date].filter(Boolean).join(" · ");
}

function HistoricalHolder({ holder }) {
  return <div className="playerRecordHolder">
    <span>{holder.name || holder.school}</span>
    <span className="kicker">{holder.name ? historicalDetails(holder) :
      [holder.opponent ? `vs. ${holder.opponent}` : null, holder.date].filter(Boolean).join(" · ")}</span>
  </div>;
}

function DynastyHolder({ holder, names, teams, career }) {
  const school = teams.get(holder.teamId);
  const opponent = teams.get(holder.opponentId);
  return <div className="playerRecordHolder">
    <RecordHolder holder={holder} names={names} teams={teams} />
    <span className="kicker">
      {holder.playerUid && school && <><ProfileLink to={`/team/${holder.teamId}?season=${holder.seasonYear}`}>{school}</ProfileLink>{" · "}</>}
      {holder.game && holder.name && school && `${school} · `}
      {opponent && `vs. ${opponent} · `}
      {career ? "Through " : ""}{holder.seasonYear}{holder.game && ` · Week ${holder.game.week}`}
    </span>
  </div>;
}

export default function PlayerRecords({ dynasty }) {
  const [scope, setScope] = useState("fbsSeason");
  const [period, setPeriod] = useState("schoolSeason");
  const [school, setSchool] = useState("");
  const [result, setResult] = useState(null);
  const id = dynasty?.id;
  const revision = dynasty?.archiveRevision;
  useEffect(() => {
    if (!id) return;
    let active = true;
    Promise.all([readRecordArchive(id), db.latestTeamSeasons.where({ dynastyId: id }).toArray()]).then(([baseline, teams]) => {
      if (active) setResult({
        id, revision,
        book: new Map([...careerRecordMarks(baseline.archive), ...nationalPlayerMarks(careerRecordMarks(baseline.national)), ...baseline.gamesAndTeams]),
        teams: new Map(teams.map((team) => [String(team.tgid), [team.tdna, team.tmna].filter(Boolean).join(" ")])),
      });
    }).catch(() => { if (active) setResult({ id, revision, error: true }); });
    return () => { active = false; };
  }, [id, revision]);

  const current = result?.id === id && result?.revision === revision ? result : null;
  const book = current?.book ?? emptyBook;
  const teamNames = current?.teams ?? emptyBook;
  const teams = useMemo(() => [...new Set([...book.values()].filter((mark) => /\/school(?:Season|Game)$/.test(mark.scope))
    .map((mark) => mark.scope.split("/")[0]))].map((key) => [key, teamNames.get(key) || "School unavailable"])
    .sort((a, b) => a[1].localeCompare(b[1])), [book, teamNames]);
  const userSchool = dynasty?.loadedSaveStatus?.userTeamIds?.[0];
  const schoolId = teams.some(([id]) => id === school) ? school
    : teams.some(([id]) => id === String(userSchool)) ? String(userSchool) : teams[0]?.[0] ?? "";
  const activeScope = scope === "school" ? `${schoolId}/${period}` : scope;
  const sourceScope = scope === "school" ? playerScopes[period] : scope;
  const marks = useMemo(() => fbsRecords.filter((seed) => seed.scope === sourceScope).flatMap((seed) => {
    const candidate = book.get(`${activeScope}:${seed.metric}`);
    if (activeScope.includes("/")) return candidate ? [{ ...seed, state: "archive", mark: candidate, holders: candidate.holders }] : [];
    const state = compareFbsMark(seed, candidate);
    return [{ ...seed, historicalHolders: seed.holders, state, mark: state === "historical" ? null : candidate,
      holders: state === "historical" ? [] : candidate.holders }];
  }), [book, activeScope, sourceScope]);
  const names = useRecordHolderNames(id, marks);
  const events = useMemo(() => latestRecordMilestones(dynasty?.playerRecordWatch), [dynasty?.playerRecordWatch]);
  const groups = [...new Set(marks.map((mark) => mark.group))];

  return <div className="playerRecordsPage">
    <PageHeader category="Statistics" context="FBS record book" title="Player Records" />
    <p className="kicker playerRecordsIntro">
      <a href={FBS_RECORD_SOURCE} target="_blank" rel="noreferrer">NCAA FBS Record Book ({FBS_RECORD_EDITION})</a>
      {" sets the benchmarks. A higher mark replaces it only in the active dynasty."}
    </p>
    {current?.error && <p role="alert">Could not load dynasty stats. Showing the NCAA benchmarks.</p>}
    {id && !current && <p className="kicker" role="status">Checking the dynasty archive…</p>}
    {current && <RecordMilestones events={events} dynastyId={id} teams={teamNames} />}
    <div className="playerRecordsControls">
      <div className="playerStatsSubTabs" role="group" aria-label="Record scope">
        {scopes.map(([key, label]) => <button key={key} type="button"
          className={`playerStatsSubTabBtn${scope === key ? " active" : ""}`} aria-pressed={scope === key} onClick={() => setScope(key)}>{label}</button>)}
      </div>
      {scope === "school" && teams.length > 0 && <div className="playerRecordsFilters">
        <select aria-label="School" value={schoolId} onChange={(e) => setSchool(e.target.value)}>
          {teams.map(([key, name]) => <option key={key} value={key}>{name}</option>)}
        </select>
        <select aria-label="School record period" value={period} onChange={(e) => setPeriod(e.target.value)}>
          <option value="schoolSeason">Single season</option>
          <option value="schoolCareer">Career</option>
          <option value="schoolGame">Individual game</option>
        </select>
      </div>}
    </div>
    {(scope === "fbsGame" || (scope === "school" && period === "schoolGame")) && <p className="kicker playerRecordsIntro">
      Game comparisons use final scores and player standout stats saved by the game. Other marks are historical reference only.
    </p>}
    {scope === "school" && <p className="kicker playerRecordsIntro">School marks use this dynasty’s saved stats, not the school’s real-world history.</p>}
    {scope === "fbsCareer" && <p className="kicker playerRecordsIntro">Dynasty career totals use archived seasons played for FBS schools.</p>}
    {groups.length === 0 ? <p className="kicker">No matching records in this dynasty yet.</p> :
      <div className="playerRecordsGrid">
        {groups.map((category) => <section key={category} className="playerRecordsCategory" aria-label={category}>
          <h2>{category}</h2>
          <table className="table">
            <thead><tr><th>Record / holder</th><th className="statCol">Mark</th></tr></thead>
            <tbody>{marks.filter((row) => row.group === category).map((row) => <tr key={row.key}>
              <td>
                <strong>{recordMetricLabel(row.metric)}</strong>
                {(row.state === "historical" || row.state === "tied") && row.historicalHolders.map((holder, i) =>
                  <HistoricalHolder key={i} holder={holder} />)}
                {row.holders.map((holder) => <DynastyHolder key={holder.identity} holder={holder} names={names} teams={teamNames}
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
