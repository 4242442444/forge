import test from 'node:test';
import assert from 'node:assert/strict';
import { compileComposition } from '../plugins/visualforge/skills/visualforge-studio/scripts/composition.mjs';
import { validateCreativeBrief } from '../plugins/visualforge/skills/visualforge-studio/scripts/web-creative.mjs';
import { validateWebHero } from '../plugins/visualforge/skills/visualforge-studio/scripts/web-hero.mjs';
import { webResearchReport } from '../plugins/visualforge/skills/visualforge-studio/scripts/web-research.mjs';

const plan = {
  schema: 1, route: 'web',
  intent: 'Make the product silhouette readable before adding decoration.',
  foundation: { file: 'hero.png', sha256: 'a'.repeat(64), origin: 'original', license: 'Example only' },
  layers: [{ id: 'highlight', kind: 'focus', strength: 50, purpose: 'Separate subject from backdrop' }],
  presets: { guided: ['highlight'], expressive: ['highlight'] }
};

test('guided mode retains the base and enables a declared layer', () => {
  const result = compileComposition(plan, { preset: 'guided', intensity: 50 });
  assert.equal(result.foundation.readOnly, true);
  assert.equal(result.layers[0].id, 'highlight');
});
test('source mode keeps the base without enhancement layers', () => {
  assert.deepEqual(compileComposition(plan, { preset: 'source' }).layers, []);
});
test('invalid briefs and research boards do not pass', () => {
  assert.throws(() => validateCreativeBrief({}));
  assert.throws(() => webResearchReport({}));
  assert.equal(typeof validateWebHero, 'function');
});
