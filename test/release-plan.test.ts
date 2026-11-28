import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { bump, FIRST, levelOf, nextVersion, upstreamIn } from "../scripts/release-plan.ts";

describe("release plan", () => {
  test("the first release has the first version", () => {
    assert.equal(nextVersion(undefined, "2.24.0"), FIRST);
  });

  test("an upstream change raises the version by the same level", () => {
    const last = { version: "1.4.2", upstream: "2.24.0" };
    assert.equal(nextVersion(last, "2.24.1"), "1.4.3");
    assert.equal(nextVersion(last, "2.25.0"), "1.5.0");
    assert.equal(nextVersion(last, "3.0.0"), "2.0.0");
  });

  test("nothing is released without an upstream change or a request", () => {
    assert.equal(nextVersion({ version: "1.4.2", upstream: "2.24.0" }, "2.24.0"), undefined);
  });

  test("a requested level is used when it is the higher one", () => {
    const last = { version: "1.4.2", upstream: "2.24.0" };
    assert.equal(nextVersion(last, "2.24.0", "patch"), "1.4.3");
    assert.equal(nextVersion(last, "2.24.1", "minor"), "1.5.0");
    assert.equal(nextVersion(last, "2.25.0", "patch"), "1.5.0");
  });

  test("levels and bumps follow semantic versioning", () => {
    assert.equal(levelOf("2.24.0", "2.24.0"), undefined);
    assert.equal(levelOf("2.24.0", "2.30.7"), "minor");
    assert.throws(() => levelOf("2.24.0", "2.23.9"), /older/);
    assert.throws(() => levelOf("2.24.0", "2.25.0-rc.1"), /not a release version/);
    assert.equal(bump("1.9.9", "major"), "2.0.0");
    assert.equal(bump("1.9.9", "minor"), "1.10.0");
  });

  test("the upstream version is read from package-lock.json", () => {
    const lockfile = JSON.stringify({ packages: { "node_modules/@gravity-ui/icons": { version: "2.24.0" } } });
    assert.equal(upstreamIn(lockfile), "2.24.0");
    assert.throws(() => upstreamIn("{}"), /no @gravity-ui\/icons/);
  });
});
