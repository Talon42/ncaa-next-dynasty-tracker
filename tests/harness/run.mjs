import { Report, timed } from "./report.mjs";
import { withApplication } from "./node-runtime.mjs";
import { readFixtures } from "./fixtures.mjs";
import { makeReplay, startYear } from "./replay.mjs";

import { validateTimeline } from "../validators/index.mjs";

const report = new Report("dynasty", ["Fresh chronological production decoder and importer replay"]);
try {
  const fixtures = await timed(report.timings, "readAndHash", readFixtures);
  report.fixtureCount = fixtures.length;
  await withApplication(async (app) => {
    const id = await app.createDynasty({ name: "Regression timeline", startYear });
    const checkpoint = makeReplay(app, report, fixtures);
    let before;
    for (const index of fixtures.keys()) {
      const result = await checkpoint({ scenario: "timeline", index, dynastyId: id, before,
        validate: (context) => validateTimeline(context, index),
      });
      before = result.state;
    }
  });
} catch (error) {
  report.issue(error.message.startsWith("Fixture ") ? "blocked" : "error", "RUN", {}, { message: error.message, stack: error.stack });
}
await report.save(30_000);
