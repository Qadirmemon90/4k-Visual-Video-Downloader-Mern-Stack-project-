import { ArrowRight, BadgeCheck, Gauge, LockKeyhole, ShieldCheck, Smartphone, WandSparkles } from 'lucide-react';
import { Link } from 'react-router';
import { Downloader } from '../components/Downloader';
import { SocialPlatformIcon } from '../components/SocialPlatformIcon';
import { usePublicConfig } from '../public-config';
import { trackAnalyticsEvent } from '../analytics';

const platforms = [
  { platform: 'instagram', name: 'Instagram', description: 'Public reels and video posts', path: '/instagram-video-downloader', mark: 'ig' },
  { platform: 'facebook', name: 'Facebook', description: 'Eligible public video links', path: '/facebook-video-downloader', mark: 'fb' },
  { platform: 'tiktok', name: 'TikTok', description: 'Public video share links', path: '/tiktok-video-downloader', mark: 'tt' },
  { platform: 'youtube', name: 'YouTube', description: 'Permitted and supported media', path: '/youtube-video-downloader', mark: 'yt' },
] as const;

export function HomePage() {
  const config = usePublicConfig().data;
  const externalApp = config?.externalApp;
  const visiblePlatforms = platforms.filter(({ platform }) => config?.providers.find((provider) => provider.platform === platform)?.pageVisible !== false);
  return <>
    <section className="hero">
      <div className="hero-glow"/><div className="hero-copy"><div className="pill"><WandSparkles/> Simple. Fast. Responsible.</div><h1>Your favorite videos.<br/><span>Ready when you are.</span></h1><p>Paste a supported public link and discover the formats genuinely available from the configured source.</p><div className="trust-row"><span><ShieldCheck/> Strict URL checks</span><span><LockKeyhole/> Privacy minded</span><span><Gauge/> Streamed efficiently</span></div></div>
      <Downloader />
    </section>
    <section className="platform-section"><div className="section-heading"><div><span className="kicker">SUPPORTED PLATFORMS</span><h2>One downloader. Configured destinations.</h2></div><p>Each service is isolated behind its own authorized adapter, so availability stays accurate and maintainable.</p></div><div className="platform-grid">{visiblePlatforms.map(({ platform, name, description, path, mark }) => {const provider=config?.providers.find(item=>item.platform===platform);return <Link className="platform-card" to={path} key={name}><span className={`platform-mark ${mark}`}><SocialPlatformIcon platform={platform}/></span><div><h3>{name}</h3><p>{provider?.description||description} · {provider?.available?'Available':'Configuration required'}</p></div><ArrowRight/></Link>})}</div></section>
    <section className="steps"><span className="kicker">HOW IT WORKS</span><h2>Three steps. No guesswork.</h2><div className="step-grid"><article><b>01</b><h3>Copy a public link</h3><p>Choose content you’re authorized to use from a supported platform.</p></article><article><b>02</b><h3>Check availability</h3><p>The server validates the host and asks the matching provider for real metadata.</p></article><article><b>03</b><h3>Select a real format</h3><p>Only genuinely available quality and format options are displayed.</p></article></div></section>
    {externalApp?.enabled&&externalApp.playStoreUrl&&<section className="app-banner"><div className="app-icon"><Smartphone/></div><div><span className="kicker">GOOGLE PLAY APP</span><h2>{externalApp.name}</h2><p>{externalApp.description || 'Open the official Google Play listing for the dedicated mobile experience.'}</p></div><a className="secondary-button" href={externalApp.playStoreUrl} target="_blank" rel="noopener noreferrer" onClick={()=>trackAnalyticsEvent('google_play_click',{placement:'home_banner'})}>{externalApp.ctaText} <ArrowRight/></a></section>}
    <section className="responsible"><BadgeCheck/><div><h2>Download responsibly</h2><p>Only download content when allowed by law, the rights holder, your own authorization, and the platform’s functionality. This website does not bypass DRM, private accounts, logins, paywalls, CAPTCHAs, or access controls.</p></div></section>
  </>;
}
