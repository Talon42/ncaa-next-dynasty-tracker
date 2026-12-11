import { useEffect, useMemo, useState } from "react";
import PageHeader from "../../components/PageHeader";
import ProfileLink from "../../components/football/ProfileLink";
import { db } from "../../database/db";
import { careerRecordMarks, latestRecordMilestones, recordMetrics } from "../../domain/records/playerRecords";
import { readRecordBaseline } from "../../services/playerRecordService";
import RecordMilestones, { RecordHolder, useRecordHolderNames } from "./RecordMilestones";

const scopes = [["season", "Single season"], ["career", "Career"], ["school", "School"]];
const emptyBook = new Map();

export default function PlayerRecords({ dynasty }) {
  const [scope, setScope] = useState("season");
  const [period, setPeriod] = useState("schoolSeason");
  const [school, setSchool] = useState("");
  const [result, setResult] = useState(null);
  const id = dynasty?.id;
  const revision = dynasty?.archiveRevision;
  useEffect(() => {
    if (!id) return;
    let active = true;
    Promise.all([readRecordBaseline(id, Infinity), db.latestTeamSeasons.where({ dynastyId: id }).toArray()]).then(([baseline, teams]) => {
      if (active) setResult({ id, revision, book: careerRecordMarks(baseline), teams: new Map(teams.map((team) =>
        [String(team.tgid), [team.tdna, team.tmna].filter(Boolean).join(" ")])) });
    }).catch(() => { if (active) setResult({ id, revision, error: true }); });
    return () => { active = false; };
  }, [id, revision]);

  const current = result?.id === id && result?.revision === revision ? result : null;
  const book = current?.book ?? emptyBook;
  const teams = useMemo(() => [...new Set([...book.values()].filter((mark) => mark.scope.endsWith("/schoolSeason"))
    .map((mark) => mark.scope.split("/")[0]))].map((key) => [key, current?.teams?.get(key) || "School unavailable"])
    .sort((a, b) => a[1].localeCompare(b[1])), [book, current]);
  const userSchool = dynasty?.loadedSaveStatus?.userTeamIds?.[0];
  const schoolId = teams.some(([id]) => id === school) ? school
    : teams.some(([id]) => id === String(userSchool)) ? String(userSchool) : teams[0]?.[0] ?? "";
  const activeScope = scope === "school" ? `${schoolId}/${period}` : scope;
  const marks = useMemo(() => recordMetrics.map(([key, label, category]) =>
    ({ key, label, category, ...book.get(`${activeScope}:${key}`) })).filter((mark) => mark.holders), [book, activeScope]);
  const names = useRecordHolderNames(id, marks);
  const events = useMemo(() => latestRecordMilestones(dynasty?.playerRecordWatch), [dynasty?.playerRecordWatch]);

  return <div className="playerRecordsPage">
    <PageHeader category="Statistics" context="Dynasty archive" title="Player Records" />
    <p className="kicker playerRecordsIntro">Records from the seasons in this dynasty archive. Career totals only include stats the tracker has saved.</p>
    {!id ? <p className="kicker">Select a dynasty to view its records.</p> :
      current?.error ? <p role="alert">Could not load player records. Try opening the page again.</p> :
      !current ? <p className="kicker" role="status">Loading records…</p> :
      !book.size ? <p className="kicker">No player stats have been recorded in this dynasty yet.</p> : <>
        <RecordMilestones events={events} dynastyId={id} teams={current.teams} />
        <div className="playerRecordsControls">
          <div className="playerStatsSubTabs" role="group" aria-label="Record scope">
            {scopes.map(([key, label]) => <button key={key} type="button"
              className={`playerStatsSubTabBtn${scope === key ? " active" : ""}`} aria-pressed={scope === key} onClick={() => setScope(key)}>{label}</button>)}
          </div>
          {scope === "school" && <div className="playerRecordsFilters">
            <select aria-label="School" value={schoolId} onChange={(e) => setSchool(e.target.value)}>
              {teams.map(([key, name]) => <option key={key} value={key}>{name}</option>)}
            </select>
            <select aria-label="School record period" value={period} onChange={(e) => setPeriod(e.target.value)}>
              <option value="schoolSeason">Single season</option>
              <option value="schoolCareer">Career</option>
            </select>
          </div>}
        </div>
        <div className="playerRecordsGrid">
          {["Offense", "Defense", "Special teams"].map((category) => {
            const rows = marks.filter((row) => row.category === category);
            return <section key={category} className="playerRecordsCategory" aria-label={category}>
              <h2>{category}</h2>
              {rows.length > 0 ? <table className="table">
                <thead><tr><th>Record / holder</th><th className="statCol">Mark</th></tr></thead>
                <tbody>{rows.map((mark) => <tr key={mark.metric}>
                  <td><strong>{mark.label}</strong>
                    {mark.holders.map((holder) => <div key={holder.identity} className="playerRecordHolder">
                      <RecordHolder holder={holder} names={names} />
                      <span className="kicker"><ProfileLink to={`/team/${holder.teamId}?season=${holder.seasonYear}`}>
                        {current.teams.get(holder.teamId) || "School unavailable"}</ProfileLink>
                        {" · "}{(scope === "career" || (scope === "school" && period === "schoolCareer")) ? "Through " : ""}{holder.seasonYear}</span>
                    </div>)}
                  </td>
                  <td className="statCol playerRecordValue">{mark.value.toLocaleString("en-US", { maximumFractionDigits: 1 })}</td>
                </tr>)}</tbody>
              </table> : <p className="kicker">No records yet.</p>}
            </section>;
          })}
        </div>
      </>}
  </div>;
}
