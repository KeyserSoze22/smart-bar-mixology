// ============================================================================
// LEARN: an index of guides, and one guide at a time
// ============================================================================
import { Empty, Icon, Page } from '../components/ui';
import { GUIDES } from '../data/guides';

export function Learn({ topic }: { topic: string }) {
  if (!topic) {
    return (
      <Page title="Learn">
        <p className="lead">Short answers for when your hands are wet.</p>
        <ul className="guides">
          {GUIDES.map((g) => (
            <li key={g.id}><a href={`#/learn/${g.id}`}><span><b>{g.title}</b><small>{g.summary}</small></span><Icon name="next" /></a></li>
          ))}
        </ul>
      </Page>
    );
  }
  const guide = GUIDES.find((g) => g.id === topic);
  if (!guide) return <Page title="Guide not found" back><Empty title="That guide is not here" action={<a className="button" href="#/learn">See all guides</a>}>It may have been renamed.</Empty></Page>;
  return (
    <Page title={guide.title} back>
      <div className="entries">
        {guide.entries.map((e) => (
          <section key={e.title}>
            <h2>{e.title}{e.tag && <span className="tag">{e.tag}</span>}</h2>
            <p>{e.text}</p>
            {e.points && <ul>{e.points.map((p) => <li key={p}>{p}</li>)}</ul>}
          </section>
        ))}
      </div>
    </Page>
  );
}
