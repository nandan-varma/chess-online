import { useEffect } from 'react';

const SITE = 'https://chess.nandanvarma.com';
const OG_IMAGE = 'https://chess.nandanvarma.com/favicon.ico';

const HOME_SEO = {
  title: 'Chess Online: Play with Friends or the AI',
  description:
    'Play free online chess with friends in real time, share one board for local two-player games, or challenge the AI at adjustable difficulty levels.',
  path: '/',
};

interface Seo {
  title: string;
  description: string;
  path: string;
  noindex?: boolean;
}

function setMeta(attribute: 'name' | 'property', key: string, content: string) {
  let element = document.head.querySelector<HTMLMetaElement>(
    `meta[${attribute}="${key}"]`
  );
  if (!element) {
    element = document.createElement('meta');
    element.setAttribute(attribute, key);
    document.head.appendChild(element);
  }
  element.setAttribute('content', content);
}

function setCanonical(href: string) {
  let element = document.head.querySelector<HTMLLinkElement>(
    'link[rel="canonical"]'
  );
  if (!element) {
    element = document.createElement('link');
    element.setAttribute('rel', 'canonical');
    document.head.appendChild(element);
  }
  element.setAttribute('href', href);
}

function applySeo({ title, description, path, noindex = false }: Seo) {
  const url = path === '/' ? `${SITE}/` : `${SITE}${path}`;
  document.title = title;
  setMeta('name', 'description', description);
  setMeta('name', 'robots', noindex ? 'noindex, nofollow' : 'index, follow');
  setMeta('property', 'og:title', title);
  setMeta('property', 'og:description', description);
  setMeta('property', 'og:url', url);
  setMeta('property', 'og:image', OG_IMAGE);
  setCanonical(url);
  const jsonLd = document.head.querySelector<HTMLScriptElement>(
    'script[type="application/ld+json"][data-seo]'
  );
  if (!jsonLd) return;
  jsonLd.textContent = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    name: 'Chess Online',
    description,
    url,
    applicationCategory: 'GameApplication',
    operatingSystem: 'Web',
    author: {
      '@type': 'Person',
      name: 'Nandan Varma',
      url: 'https://www.nandan.fyi',
    },
  });
}

export function useSeo(seo: Seo) {
  const { title, description, path, noindex = false } = seo;
  useEffect(() => {
    applySeo({ title, description, path, noindex });
    return () => applySeo(HOME_SEO);
  }, [title, description, path, noindex]);
}
