import assert from 'node:assert/strict';
import test from 'node:test';
import { brand, desktopInstallerPlatforms, languages, marketLinks, plannedPlatforms, routeMap } from './index.js';
import { normalizePlatform } from '../shared/platform.js';

test('localized pages use the site brand and link to registered destinations', () => {
  for (const [lang, copy] of Object.entries(languages)) {
    const sections = copy.documents.docSections;
    for (const text of [
      copy.seo.title, copy.home.heroIntro, copy.home.workflow.eyebrow,
      sections[0].intro, sections[1].intro, copy.download.intro, copy.news.intro,
    ]) {
      assert.ok(text.includes(brand.name), text);
    }
    const local = new Set([...Object.values(routeMap[lang]), marketLinks[lang]]);
    for (const card of sections.flatMap((section) => section.cards)) {
      if (card.href?.startsWith('/')) assert.ok(local.has(card.href), card.href);
      if (!card.href) assert.notEqual(card.status, 'ready', card.title);
    }
  }
});

test('platform metadata and browser detection agree', () => {
  const platforms = [...desktopInstallerPlatforms, ...plannedPlatforms];
  assert.equal(new Set(platforms.map((item) => item.key)).size, platforms.length);
  for (const platform of platforms) {
    assert.ok(platform.logo);
    for (const lang of Object.keys(languages)) {
      assert.ok(platform[lang].label && platform[lang].support);
    }
    if (platform.detect) assert.equal(normalizePlatform(platform.key), platform.key);
  }
  assert.equal(normalizePlatform('Darwin'), 'mac');
  assert.equal(normalizePlatform('Win32'), 'windows');
  assert.equal(normalizePlatform('Linux x86_64'), 'linux');
  assert.equal(normalizePlatform('unknown'), 'unknown');
});
