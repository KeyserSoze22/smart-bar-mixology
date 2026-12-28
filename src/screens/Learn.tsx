// ============================================================================
// LEARN: an index of guides, and one guide at a time
// ============================================================================
import { DiceButton } from '../components/Dice';
import { Empty, Icon, Page } from '../components/ui';
import { guidesFor } from '../data/guides';
import { useSettings } from '../state/store';

export function Learn({ topic }: { topic: string }) {
  const guides = guidesFor(useSettings().show === 'zero');
  if (!topic) {
    return (
      <Page title="Learn" actions={<DiceButton />}>
        <p className="lead">Short answers for when your hands are wet.</p>
        <ul className="guides">
          {guides.map((g) => (
            <li key={g.id}><a href={`#/learn/${g.id}`}><span><b>{g.title}</b><small>{g.summary}</small></span><Icon name="next" /></a></li>
          ))}
        </ul>
      </Page>
    );
  }
  const guide = guides.find((g) => g.id === topic);
  if (!guide) return <Page title="Guide not found" back><Empty title="That guide is not here" action={<a className="button" href="#/learn">See all guides</a>}>It may have been renamed.</Empty></Page>;
  return (
    <Page title={guide.title} back actions={<DiceButton />}>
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
