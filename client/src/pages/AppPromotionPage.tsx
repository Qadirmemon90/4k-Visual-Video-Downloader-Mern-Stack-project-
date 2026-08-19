import { ExternalLink, Smartphone } from 'lucide-react';
import { SiGoogleplay } from 'react-icons/si';
import { trackAnalyticsEvent } from '../analytics';
import { usePublicConfig } from '../public-config';

export default function AppPromotionPage() {
  const query = usePublicConfig();
  const app = query.data?.externalApp;
  const available = Boolean(app?.enabled && app.playStoreUrl);
  return <section className="inner-page app-page"><div className="app-icon large"><Smartphone/></div><span className="kicker">GOOGLE PLAY APP</span><h1>{app?.name || '4K Visual Video Downloader'}</h1><p className="lead">{app?.description || 'Use the website now, or open the official Google Play listing when the administrator enables it.'}</p>{available?<a className="primary-button" href={app!.playStoreUrl} target="_blank" rel="noopener noreferrer" onClick={()=>trackAnalyticsEvent('google_play_click',{placement:'app_page'})}><SiGoogleplay/>{app!.ctaText}<ExternalLink/></a>:<button className="primary-button" disabled>{query.isLoading?'Loading app link…':'Google Play link not configured'} <ExternalLink/></button>}<div className="content-panel"><h2>One link, controlled from Admin</h2><p>The Navbar, homepage promotion, and this button use the same validated Google Play URL from Admin → External app. Updating it once updates every public placement.</p></div></section>;
}
