export const SITE_ORIGIN = 'https://mymedsrecord.co.uk';

export const HOME_TITLE = 'Free medication tracker UK | My Meds Record';

export const HOME_DESCRIPTION =
  'Free medication tracker UK. My Meds Record is a medication record app for a daily medication log, medication history tracker and personal health diary. No subscriptions and no advertising.';

export const HOME_SEO_PHRASES = [
  'Free medication tracker UK',
  'Medication record app',
  'Daily medication log',
  'Medication history tracker',
  'Personal health diary',
] as const;

export type PageSeo = {
  title: string;
  description: string;
  canonicalPath: string;
  index: boolean;
};

const PUBLIC_PAGES: Record<string, PageSeo> = {
  '/': {
    title: HOME_TITLE,
    description: HOME_DESCRIPTION,
    canonicalPath: '/',
    index: true,
  },
  '/privacy': {
    title: 'Privacy Policy | My Meds Record',
    description:
      'How My Meds Record stores account details and the medication and health records you choose to enter.',
    canonicalPath: '/privacy',
    index: true,
  },
  '/terms': {
    title: 'Terms of Use | My Meds Record',
    description:
      'Terms for using My Meds Record, a free personal medication record app offered in the United Kingdom.',
    canonicalPath: '/terms',
    index: true,
  },
  '/signed-out': {
    title: 'Signed out | My Meds Record',
    description: 'You have signed out of My Meds Record on this device.',
    canonicalPath: '/signed-out',
    index: false,
  },
};

export function seoForPath(pathname: string, signedIn: boolean): PageSeo {
  if (pathname === '/' && signedIn) {
    return {
      title: 'Today | My Meds Record',
      description: HOME_DESCRIPTION,
      canonicalPath: '/',
      index: false,
    };
  }

  const publicPage = PUBLIC_PAGES[pathname];
  if (publicPage) return publicPage;

  return {
    title: 'My Meds Record',
    description: HOME_DESCRIPTION,
    canonicalPath: '/',
    index: false,
  };
}

export function canonicalUrl(path: string): string {
  if (path === '/') return `${SITE_ORIGIN}/`;
  return `${SITE_ORIGIN}${path}`;
}

function upsertMeta(selector: string, create: () => HTMLMetaElement, content: string) {
  let element = document.head.querySelector(selector) as HTMLMetaElement | null;
  if (!element) {
    element = create();
    document.head.appendChild(element);
  }
  element.setAttribute('content', content);
}

function upsertCanonical(href: string) {
  let element = document.head.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
  if (!element) {
    element = document.createElement('link');
    element.setAttribute('rel', 'canonical');
    document.head.appendChild(element);
  }
  element.setAttribute('href', href);
}

export function applyPageSeo(seo: PageSeo) {
  const url = canonicalUrl(seo.canonicalPath);
  document.title = seo.title;
  upsertCanonical(url);
  upsertMeta('meta[name="description"]', () => {
    const meta = document.createElement('meta');
    meta.setAttribute('name', 'description');
    return meta;
  }, seo.description);
  upsertMeta('meta[name="robots"]', () => {
    const meta = document.createElement('meta');
    meta.setAttribute('name', 'robots');
    return meta;
  }, seo.index ? 'index, follow' : 'noindex, nofollow');
  upsertMeta('meta[property="og:title"]', () => {
    const meta = document.createElement('meta');
    meta.setAttribute('property', 'og:title');
    return meta;
  }, seo.title);
  upsertMeta('meta[property="og:description"]', () => {
    const meta = document.createElement('meta');
    meta.setAttribute('property', 'og:description');
    return meta;
  }, seo.description);
  upsertMeta('meta[property="og:url"]', () => {
    const meta = document.createElement('meta');
    meta.setAttribute('property', 'og:url');
    return meta;
  }, url);
  upsertMeta('meta[name="twitter:title"]', () => {
    const meta = document.createElement('meta');
    meta.setAttribute('name', 'twitter:title');
    return meta;
  }, seo.title);
  upsertMeta('meta[name="twitter:description"]', () => {
    const meta = document.createElement('meta');
    meta.setAttribute('name', 'twitter:description');
    return meta;
  }, seo.description);
}
