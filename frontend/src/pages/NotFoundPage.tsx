import { Link } from 'react-router';
export function NotFoundPage() { return <section className="inner-page not-found"><span>404</span><h1>That page wandered off.</h1><p>The address may be outdated or incorrect.</p><Link className="primary-button" to="/">Return to downloader</Link></section>; }
