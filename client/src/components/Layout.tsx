import { Download, Menu, Moon, Sparkles } from 'lucide-react';
import { SiGoogleplay } from 'react-icons/si';
import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router';
import { SeoManager } from './SeoManager';
import { usePublicConfig } from '../public-config';
import { AnalyticsManager, trackAnalyticsEvent } from '../analytics';
import { VisitorHeartbeat } from './VisitorHeartbeat';

const downloaderLinks = [
  ['instagram', 'Instagram', '/instagram-video-downloader'],
  ['facebook', 'Facebook', '/facebook-video-downloader'],
  ['tiktok', 'TikTok', '/tiktok-video-downloader'],
  ['youtube', 'YouTube', '/youtube-video-downloader'],
] as const;

export function Layout() {
  const [open, setOpen] = useState(false);
  const [dark, setDark] = useState(() => localStorage.getItem('theme') !== 'light');
  const config = usePublicConfig().data;
  const navigation = config?.navigation ?? { faqUrl: '/faq', blogUrl: '/blog', contactUrl: '/contact', privacyUrl: '/privacy-policy', termsUrl: '/terms-of-service', copyrightUrl: '/copyright-policy' };
  const appVisible = Boolean(config?.externalApp.enabled && config.externalApp.playStoreUrl);
  const visibleDownloaders = downloaderLinks.filter(([platform]) => config?.providers.find((provider) => provider.platform === platform)?.pageVisible !== false);
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    localStorage.setItem('theme', dark ? 'dark' : 'light');
  }, [dark]);

  return <>
    <SeoManager/>
    <AnalyticsManager/>
    <VisitorHeartbeat/>
    <header className="site-header">
      <Link className="brand" to="/" aria-label={`${config?.general.siteName ?? '4K Visual'} home`}><img src="/logo.svg" alt=""/><span>{config?.general.siteName ?? '4K Visual'}</span></Link>
      <button className="icon-button mobile-menu" onClick={() => setOpen(!open)} aria-label="Toggle menu" aria-expanded={open}><Menu /></button>
      <nav className={open ? 'main-nav open' : 'main-nav'} aria-label="Primary navigation">
        <NavLink to="/">Downloader</NavLink>{appVisible&&<a className="google-play-nav" href={config!.externalApp.playStoreUrl} target="_blank" rel="noopener noreferrer" onClick={()=>trackAnalyticsEvent('google_play_click',{placement:'navbar'})}><SiGoogleplay/>Google Play</a>}<DynamicNavLink to={navigation.faqUrl}>FAQ</DynamicNavLink><DynamicNavLink to={navigation.blogUrl}>Blog</DynamicNavLink><DynamicNavLink to={navigation.contactUrl}>Contact</DynamicNavLink>
      </nav>
      <button className="icon-button theme-button" onClick={() => setDark(!dark)} aria-label="Toggle color theme"><Moon /></button>
    </header>
    <main><Outlet /></main>
    <footer className="footer">
      <div><Link className="brand" to="/"><Download/><span>{config?.general.siteName ?? '4K Visual'}</span></Link><p>{config?.general.tagline || 'Download responsibly. Your link is validated before processing.'}</p>{config?.general.contactEmail&&<a href={`mailto:${config.general.contactEmail}`}>{config.general.contactEmail}</a>}</div>
      <div><h2>Downloaders</h2>{visibleDownloaders.map(([,label,to])=><Link key={to} to={to}>{label}</Link>)}</div>
      <div><h2>Legal</h2><DynamicLink to={navigation.privacyUrl}>Privacy</DynamicLink><DynamicLink to={navigation.termsUrl}>Terms</DynamicLink><DynamicLink to={navigation.copyrightUrl}>Copyright</DynamicLink><Link to="/acceptable-use-policy">Acceptable use</Link></div>
      <div className="footer-note"><Sparkles size={18}/><span>Fast web experience. Installable where your browser supports PWAs.</span></div>
    </footer>
  </>;
}

function external(destination:string){return /^https:\/\//i.test(destination)}
function DynamicLink({to,children}:{to:string;children:React.ReactNode}){return external(to)?<a href={to} target="_blank" rel="noopener noreferrer">{children}</a>:<Link to={to}>{children}</Link>}
function DynamicNavLink({to,children}:{to:string;children:React.ReactNode}){return external(to)?<a href={to} target="_blank" rel="noopener noreferrer">{children}</a>:<NavLink to={to}>{children}</NavLink>}
