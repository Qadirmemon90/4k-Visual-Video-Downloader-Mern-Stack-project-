import fs from 'node:fs/promises';
import path from 'node:path';
import { Page } from '../models/page.js';
import { getSiteSettings } from '../models/site-setting.js';

const routeCopy: Record<string, { title: string; heading: string; description: string }> = {
  '/': { title: 'Video Downloader', heading: 'Download permitted public videos', description: 'Check supported Instagram, Facebook, TikTok, and YouTube links and select only formats actually reported by the configured source.' },
  '/instagram-video-downloader': { title: 'Instagram Video Downloader', heading: 'Download permitted Instagram videos', description: 'Check eligible public Instagram links with strict server-side validation.' },
  '/facebook-video-downloader': { title: 'Facebook Video Downloader', heading: 'Download permitted Facebook videos', description: 'Check eligible public Facebook video links with strict server-side validation.' },
  '/tiktok-video-downloader': { title: 'TikTok Video Downloader', heading: 'Download permitted TikTok videos', description: 'Check eligible public TikTok share links with strict server-side validation.' },
  '/youtube-video-downloader': { title: 'YouTube Video Downloader', heading: 'Download permitted YouTube videos', description: 'Use only supported functionality and content you are authorized to download.' },
  '/about': { title: 'About', heading: 'About 4K Visual', description: 'Learn about the privacy-conscious, responsible design of 4K Visual Video Downloader.' },
  '/contact': { title: 'Contact', heading: 'Contact 4K Visual', description: 'Send support, rights-holder, or general questions to the protected admin inbox.' },
  '/faq': { title: 'FAQ', heading: 'Frequently asked questions', description: 'Answers about supported links, formats, privacy, and responsible use.' },
  '/app': { title: 'Android App', heading: '4K Visual for Android', description: 'Learn about the separate Android application and its configured Google Play listing.' },
  '/blog': { title: 'Blog', heading: '4K Visual Blog', description: 'Responsible downloading guides, website updates, and useful media tips.' },
};

function escapeHtml(value: string) { return value.replace(/[&<>"]/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[character]!); }
function escapeJson(value: unknown) { return JSON.stringify(value).replace(/</g, '\\u003c'); }

export async function renderWebsiteHtml(clientDist: string, pathname: string) {
  const [template, settings] = await Promise.all([fs.readFile(path.join(clientDist, 'index.html'), 'utf8'), getSiteSettings()]);
  const cleanPath = pathname.length > 1 ? pathname.replace(/\/$/, '') : pathname;
  let copy = routeCopy[cleanPath];
  if (!copy && !cleanPath.startsWith('/admin')) {
    const slug = cleanPath.replace(/^\//, '');
    const page = await Page.findOne({ slug, visible: true, status: 'published' }).select('title excerpt seo').lean();
    if (page) copy = { title: page.seo.title || page.title, heading: page.title, description: page.seo.description || page.excerpt || settings.seo.defaultDescription };
  }
  const admin = cleanPath.startsWith('/admin');
  copy ??= { title: admin ? 'Admin' : settings.general.siteName, heading: settings.general.siteName, description: settings.seo.defaultDescription };
  const title = settings.seo.titleTemplate.includes('%s') ? settings.seo.titleTemplate.replace('%s', copy.title) : `${copy.title} | ${settings.general.siteName}`;
  const canonical = `${settings.seo.canonicalBaseUrl.replace(/\/$/, '')}${cleanPath}`;
  const robots = admin || !settings.seo.robotsIndex ? 'noindex,nofollow' : 'index,follow';
  const schema = { '@context': 'https://schema.org', '@type': 'WebPage', name: copy.heading, description: copy.description, url: canonical, isPartOf: { '@type': 'WebSite', name: settings.general.siteName, url: settings.seo.canonicalBaseUrl } };
  const staticContent = admin ? '' : `<main data-server-rendered="true"><h1>${escapeHtml(copy.heading)}</h1><p>${escapeHtml(copy.description)}</p><p>Only download content when permitted by law, the rights holder, your authorization, and the platform.</p></main>`;
  return template
    .replace(/<title>.*?<\/title>/, `<title>${escapeHtml(title)}</title>`)
    .replace(/<meta name="description" content="[^"]*"\s*\/?>/, `<meta name="description" content="${escapeHtml(copy.description)}" />`)
    .replace(/<link rel="canonical" href="[^"]*"\s*\/?>/, `<link rel="canonical" href="${escapeHtml(canonical)}" />`)
    .replace('</head>', `<meta name="robots" content="${robots}" /><meta property="og:title" content="${escapeHtml(title)}" /><meta property="og:description" content="${escapeHtml(copy.description)}" /><meta property="og:url" content="${escapeHtml(canonical)}" /><script type="application/ld+json">${escapeJson(schema)}</script></head>`)
    .replace('<div id="root"></div>', `<div id="root">${staticContent}</div>`);
}
