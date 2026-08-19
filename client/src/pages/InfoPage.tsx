export function InfoPage({ title, summary }: { title: string; summary: string }) {
  return <section className="inner-page"><span className="kicker">4K VISUAL</span><h1>{title}</h1><p className="lead">{summary}</p><div className="content-panel"><h2>Clear by design</h2><p>Detailed content for this section is published through the site’s controlled content system. Executable scripts are never accepted as page content.</p></div></section>;
}
