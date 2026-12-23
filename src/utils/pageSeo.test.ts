import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  HOME_DESCRIPTION,
  HOME_SEO_PHRASES,
  HOME_TITLE,
  canonicalUrl,
  seoForPath,
} from './pageSeo';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

function read(relativePath: string) {
  return readFileSync(path.join(root, relativePath), 'utf8');
}

describe('public homepage SEO', () => {
  it('targets the requested search phrases in the homepage title and description', () => {
    expect(HOME_TITLE).toMatch(/free medication tracker UK/i);
    expect(HOME_DESCRIPTION).toMatch(/free medication tracker UK/i);
    expect(HOME_DESCRIPTION).toMatch(/medication record app/i);
    expect(HOME_DESCRIPTION).toMatch(/daily medication log/i);
    expect(HOME_DESCRIPTION).toMatch(/medication history tracker/i);
    expect(HOME_DESCRIPTION).toMatch(/personal health diary/i);
  });

  it('puts the homepage title, description and crawl files in the public shell', () => {
    const html = read('index.html');
    expect(html).toContain(`<title>${HOME_TITLE}</title>`);
    expect(html).toContain(HOME_DESCRIPTION);
    expect(html).toContain('lang="en-GB"');
    expect(html).toContain('application/ld+json');
    expect(html).toMatch(/Free medication tracker UK/i);

    const landing = read('src/pages/LandingPage.tsx');
    for (const phrase of HOME_SEO_PHRASES) {
      expect(landing.toLowerCase()).toContain(phrase.toLowerCase());
    }
    expect(landing).toMatch(/Google, Microsoft, or email/);
    expect(landing).toMatch(/Do I need a password\?/);

    const sitemap = read('public/sitemap.xml');
    expect(sitemap).toContain('https://mymedsrecord.co.uk/');
    expect(sitemap).toContain('https://mymedsrecord.co.uk/privacy');
    expect(sitemap).toContain('https://mymedsrecord.co.uk/terms');

    const robots = read('public/robots.txt');
    expect(robots).toContain('Sitemap: https://mymedsrecord.co.uk/sitemap.xml');
    expect(robots).toContain('Disallow: /history');
    expect(robots).toContain('Disallow: /signed-out');
  });

  it('gives public pages their own canonical URLs and keeps signed-in screens out of the index', () => {
    expect(seoForPath('/', false).index).toBe(true);
    expect(canonicalUrl(seoForPath('/privacy', false).canonicalPath)).toBe(
      'https://mymedsrecord.co.uk/privacy'
    );
    expect(seoForPath('/terms', false).title).toMatch(/Terms of Use/);
    expect(seoForPath('/', true).index).toBe(false);
    expect(seoForPath('/history', true).index).toBe(false);
    expect(seoForPath('/signed-out', false).index).toBe(false);
    expect(seoForPath('/signed-out', false).title).toMatch(/Signed out/);
  });
});
