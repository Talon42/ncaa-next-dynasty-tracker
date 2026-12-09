import { fixtureByRole } from "./fixtures.mjs";
import { withApplication } from "./node-runtime.mjs";
import { makeReplay, startYear } from "./replay.mjs";
import { testProtectedRecruitRatingBackfill } from "./recruitRatings.mjs";
import { testRecruitingCaliberRollover } from "./recruitingCaliber.mjs";
import { validateTarget } from "../validators/index.mjs";
import { reportRecruitingGaps, validateRecruiting } from "../validators/recruiting.mjs";
import { readSource, validateDecoder } from "../validators/source.mjs";

const recruitingSuite = (suite) => suite === "recruiting" || suite === "all";

export function targetFixtures(suite, cached = false) {
  const roles = cached
    ? [...(recruitingSuite(suite) ? ["midRecruiting"] : []), "latest"]
    : ["seasonComplete", ...(recruitingSuite(suite) ? ["recruitingStart", "midRecruiting"] : []), "rollover", "latest"];
  return roles.map(fixtureByRole);
}

export async function runFreshTarget(report, fixtures, suite) {
  await withApplication(async (app) => {
    const dynastyId = await app.createDynasty({ name: `Targeted ${suite} replay`, startYear });
    const prepared = new Map();
    const checkpoint = makeReplay(app, report, fixtures, prepared);
    let before;
    for (const fixture of fixtures) {
      const { state } = await checkpoint({ scenario: `targeted ${suite} replay`, fixture, dynastyId, before,
        validate: (context) => {
          if (fixture.roles.includes("latest")) validateTarget(context, suite);
          else {
            context.source = readSource(context.decoded);
            if (recruitingSuite(suite)) validateRecruiting(context);
          }
          validateDecoder(context);
        },
      });
      before = state;
    }
    if (recruitingSuite(suite)) {
      await testProtectedRecruitRatingBackfill(app, report, fixtures, prepared, dynastyId);
      await testRecruitingCaliberRollover(report);
    }
  });
  if (recruitingSuite(suite)) reportRecruitingGaps(report);
}
