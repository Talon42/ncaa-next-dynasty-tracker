import { useEffect, useState } from "react";
import { db } from "../../database/db";
import {
  dynastySeasonToRecruitingClassYear,
  recruitingClassToDynastySeason,
  recruitingRankingLookupYears,
  recruitingRankingStoredYearToClassYear,
} from "../../domain/recruiting/recruitingClassYear";
import { loadTeamAbbreviationIndex } from "../../services/abbreviationService";
import { loadHometownLookup } from "../../services/hometownService";
import { loadTeamLogos } from "../../services/logoService";
import { buildRecruitingBoards } from "./recruitingViewModel";

export default function useRecruitingData({ dynastyId, currentYear, offseasonRecruiting }) {
  const [classYears, setClassYears] = useState([]);
  const [classYear, setClassYear] = useState(null);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  const sourceSeason = recruitingClassToDynastySeason(classYear);
  const offseason = offseasonRecruiting?.[sourceSeason];

  useEffect(() => {
    if (!dynastyId) return;
    let active = true;
    Promise.all([
      db.recruits.where("dynastyId").equals(dynastyId).primaryKeys(),
      db.offseasonRecruits.where("dynastyId").equals(dynastyId).primaryKeys(),
      db.recruitingClassRankings.where("dynastyId").equals(dynastyId).primaryKeys(),
    ]).then(([recruitKeys, offseasonKeys, classKeys]) => {
      if (!active) return;
      const sourceSeasonYears = [
        ...recruitKeys.map(([, year]) => Number(year)),
        ...offseasonKeys.map(([, year]) => Number(year)),
      ];
      const availableClassYears = [...new Set([
        ...sourceSeasonYears.map(dynastySeasonToRecruitingClassYear),
        ...classKeys.map(([, year]) => recruitingRankingStoredYearToClassYear(year, sourceSeasonYears)),
      ].filter(Number.isFinite))].sort((a, b) => b - a);
      setClassYears(availableClassYears);
      const preferredYear = dynastySeasonToRecruitingClassYear(currentYear);
      setClassYear((current) => availableClassYears.includes(Number(current)) ? String(current)
        : availableClassYears.includes(preferredYear) ? String(preferredYear)
          : String(availableClassYears[0] ?? "") || null);
      if (!availableClassYears.length) setData({ inSeasonRows: [], offseasonRows: [], classRankingRows: [] });
    }).catch(() => {
      if (active) setError("Could not load recruiting seasons.");
    });
    return () => { active = false; };
  }, [dynastyId, currentYear, offseasonRecruiting]);

  useEffect(() => {
    if (!dynastyId || !classYear || sourceSeason == null) return;
    let active = true;
    const seasonKey = [dynastyId, Number(sourceSeason)];
    const rankingYears = recruitingRankingLookupYears(classYear);
    Promise.all([
      db.recruits.where("[dynastyId+seasonYear]").equals(seasonKey).toArray(),
      db.offseasonRecruits.where("[dynastyId+seasonYear]").equals(seasonKey).toArray(),
      Promise.all(rankingYears.map((year) => db.recruitingClassRankings
        .where("[dynastyId+seasonYear]").equals([dynastyId, year]).toArray())),
      db.teamSeasons.where("[dynastyId+seasonYear]").equals(seasonKey).toArray(),
      db.teamSeasons.where("dynastyId").equals(dynastyId).toArray(),
      loadTeamLogos(dynastyId),
      db.logoOverrides.where({ dynastyId }).toArray(),
      loadHometownLookup(),
      loadTeamAbbreviationIndex(),
    ]).then(([recruits, offseasonRecruits, rankingSnapshots, teams, allTeamSeasons, teamLogoRows, overrideRows, hometowns, abbreviations]) => {
      if (!active) return;
      const classRankings = rankingSnapshots.find((snapshot) => snapshot.length)
        ?.map((row) => ({ ...row, seasonYear: Number(classYear) })) ?? [];

      setData(buildRecruitingBoards({
        recruits, offseasonRecruits, classRankings, teams, allTeamSeasons,
        teamLogoRows, overrideRows, hometowns, abbreviations, sourceSeason, offseason,
      }));
    }).catch(() => {
      if (active) setError("Could not load recruits for this season.");
    });
    return () => { active = false; };
  }, [dynastyId, classYear, sourceSeason, offseason]);

  function selectClassYear(year) {
    setData(null);
    setError("");
    setClassYear(year);
  }

  return { classYears, classYear, selectClassYear, data, error, offseason };
}
