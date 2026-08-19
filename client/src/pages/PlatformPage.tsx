import type { Platform } from '@4k/shared';
import { Downloader } from '../components/Downloader';

export function PlatformPage({ platform }: { platform: Platform }) {
  const display = platform[0]!.toUpperCase() + platform.slice(1);
  return <section className="inner-page platform-page"><span className="kicker">{display.toUpperCase()} DOWNLOADER</span><h1>Download permitted {display} videos</h1><p>Paste a supported public link. The server independently validates the destination and returns only media options exposed by the configured, authorized provider.</p><Downloader initialPlatform={platform}/><div className="content-panel"><h2>Responsible use</h2><p>This page does not bypass accounts, authentication, regional controls, DRM, or platform restrictions. Availability is never guaranteed and depends on the source and your authorization.</p></div></section>;
}
