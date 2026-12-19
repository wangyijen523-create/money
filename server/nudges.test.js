import { test } from "node:test";
import assert from "node:assert/strict";
import { tones, chooseNudge } from "../client/src/nudges.js";
test("所有語氣輪播，重複的 AI 文案會換成其他句子", () => {
  assert.equal(tones.length, 8);
  const all = new Set();
  for (const tone of tones) {
    const history = [];
    for (let i = 0; i < 12; i++) {
      const recent = history.slice(-5);
      const phrase = chooseNudge(tone, recent, recent.at(-1));
      assert.ok(!recent.includes(phrase));
      history.push(phrase);
      all.add(phrase);
    }
  }
  assert.equal(all.size, 48);
});
