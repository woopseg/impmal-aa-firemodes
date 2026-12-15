import test from "node:test";
import assert from "node:assert/strict";
import { normalizeMode, labelChain, pickLabel, shotCount, splitShots, ammoVariants, isSupercharged } from "../scripts/logic.mjs";

test("normalizeMode reads fireMode, falls back to flags, ignores stale flags", () => {
  assert.equal(normalizeMode({ fireMode: "burst" }), "burst");
  assert.equal(normalizeMode({}, { fireMode: "rapidFireSpread" }), "rapidFireSpread");
  assert.equal(normalizeMode({ fireMode: "normal", burst: true }), "normal");
  assert.equal(normalizeMode({ burst: true }), "burst");
  assert.equal(normalizeMode({ rapidFire: true }), "rapidFireAdv");
  assert.equal(normalizeMode({ fireMode: "weird" }), "normal");
  assert.equal(normalizeMode(), "normal");
});

test("labelChain: weapon specific first, then generic, rapid fire falls back to plain Rapid Fire", () => {
  assert.deepEqual(labelChain("Bolt Pistol", "burst"), ["Bolt Pistol | Burst", "Burst"]);
  assert.deepEqual(labelChain("Bolt Pistol", "rapidFireSpread"),
    ["Bolt Pistol | Rapid Fire Spread", "Bolt Pistol | Rapid Fire", "Rapid Fire Spread", "Rapid Fire"]);
  assert.deepEqual(labelChain("Bolt Pistol", "normal"), []);
  assert.deepEqual(labelChain(undefined, "burst"), ["Burst"]);
});

test("pickLabel ignores case and spacing, prefers earlier chain entries, returns real label", () => {
  const labels = ["Bolt Pistol", "Burst", "bolt pistol|burst", "Rapid Fire"];
  assert.equal(pickLabel(labelChain("Bolt Pistol", "burst"), labels), "bolt pistol|burst");
  assert.equal(pickLabel(labelChain("Laspistol", "burst"), labels), "Burst");
  assert.equal(pickLabel(labelChain("Laspistol", "rapidFireAdv"), labels), "Rapid Fire");
  assert.equal(pickLabel(labelChain("Laspistol", "rapidFireAdv"), ["Bolt Pistol"]), null);
  assert.equal(pickLabel([], labels), null);
});

test("shotCount: burst setting, rapid fire X, default, cap, never below 1", () => {
  const s = { burstShots: 3, rapidFireShots: 6, maxShots: 12 };
  assert.equal(shotCount("burst", s), 3);
  assert.equal(shotCount("rapidFireAdv", { ...s, rapidFireValue: 4 }), 4);
  assert.equal(shotCount("rapidFireSpread", { ...s, rapidFireValue: 0 }), 6);
  assert.equal(shotCount("rapidFireAdv", { ...s, rapidFireValue: 30 }), 12);
  assert.equal(shotCount("normal", s), 1);
  assert.equal(shotCount("burst", { ...s, burstShots: 0 }), 1);
});

test("splitShots: even split, extras to the first targets, at least one each", () => {
  assert.deepEqual(splitShots(6, 3), [2, 2, 2]);
  assert.deepEqual(splitShots(7, 3), [3, 2, 2]);
  assert.deepEqual(splitShots(2, 4), [1, 1, 1, 1]);
  assert.deepEqual(splitShots(5, 1), [5]);
  assert.deepEqual(splitShots(5, 0), []);
});

test("ammoVariants: full name and the part in brackets", () => {
  assert.deepEqual(ammoVariants("Inferno Shells"), ["Inferno Shells"]);
  assert.deepEqual(ammoVariants("Autogun Ammo (Bleeder)"), ["Autogun Ammo (Bleeder)", "Bleeder"]);
  assert.deepEqual(ammoVariants(""), []);
  assert.deepEqual(ammoVariants(undefined), []);
});

test("labelChain with ammo: W|M|A, W|M, W|A, M|A, M, A", () => {
  assert.deepEqual(labelChain("Autogun", "burst", ["Inferno Shells"]), [
    "Autogun | Burst | Inferno Shells",
    "Autogun | Burst",
    "Autogun | Inferno Shells",
    "Burst | Inferno Shells",
    "Burst",
    "Inferno Shells"
  ]);
  // normal attack: only ammo entries
  assert.deepEqual(labelChain("Autogun", "normal", ["Inferno Shells"]), ["Autogun | Inferno Shells", "Inferno Shells"]);
  assert.deepEqual(labelChain("Autogun", "normal", []), []);
  // bracket variant
  assert.deepEqual(labelChain("Autogun", "normal", ["Autogun Ammo (Bleeder)", "Bleeder"]),
    ["Autogun | Autogun Ammo (Bleeder)", "Autogun | Bleeder", "Autogun Ammo (Bleeder)", "Bleeder"]);
});

test("pickLabel with ammo: exact combination beats mode-only", () => {
  const labels = ["Autogun | Burst", "Autogun | Burst | Inferno Shells", "Autogun | Inferno Shells"];
  assert.equal(pickLabel(labelChain("Autogun", "burst", ["Inferno Shells"]), labels), "Autogun | Burst | Inferno Shells");
  assert.equal(pickLabel(labelChain("Autogun", "burst", []), labels), "Autogun | Burst");
  assert.equal(pickLabel(labelChain("Autogun", "normal", ["Inferno Shells"]), labels), "Autogun | Inferno Shells");
  assert.equal(pickLabel(labelChain("Autogun", "rapidFireAdv", ["Inferno Shells"]), labels), "Autogun | Inferno Shells");
});

test("isSupercharged reads the result first, then the dialog data", () => {
  assert.equal(isSupercharged({}, { supercharge: true }), true);
  assert.equal(isSupercharged({ supercharge: true }, {}), true);
  assert.equal(isSupercharged({ supercharge: true }, { supercharge: false }), false);
  assert.equal(isSupercharged(), false);
});

test("labelChain with Supercharge: S entries before the same entries without S", () => {
  assert.deepEqual(labelChain("Plasma Gun", "normal", [], true), [
    "Plasma Gun | Supercharged",
    "Plasma Gun | Supercharge",
    "Supercharged",
    "Supercharge"
  ]);
  assert.deepEqual(labelChain("Plasma Gun", "burst", ["Hot Shot"], true).slice(0, 5), [
    "Plasma Gun | Burst | Hot Shot | Supercharged",
    "Plasma Gun | Burst | Supercharged",
    "Plasma Gun | Hot Shot | Supercharged",
    "Plasma Gun | Supercharged",
    "Plasma Gun | Burst | Hot Shot | Supercharge"
  ]);
  const full = labelChain("Plasma Gun", "burst", ["Hot Shot"], true);
  assert.ok(full.indexOf("Plasma Gun | Supercharged") < full.indexOf("Plasma Gun | Burst | Hot Shot"));
  assert.ok(full.indexOf("Plasma Gun | Burst") < full.indexOf("Supercharged"));
  // without Supercharge the chain is unchanged
  assert.deepEqual(labelChain("Plasma Gun", "burst", [], false), ["Plasma Gun | Burst", "Burst"]);
});

test("pickLabel: supercharged plasma picks its own entry, otherwise the normal weapon entry stays", () => {
  const labels = ["Plasma Gun", "Plasma Gun | Supercharged"];
  assert.equal(pickLabel(labelChain("Plasma Gun", "normal", [], true), labels), "Plasma Gun | Supercharged");
  assert.equal(pickLabel(labelChain("Plasma Gun", "normal", [], false), labels), null);
});
