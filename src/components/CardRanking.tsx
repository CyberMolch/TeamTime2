import { Fragment, useMemo, useState } from 'react';
import { useNav } from '../nav';
import { CardCount, Player, TYPE_LABEL, TeamEvent } from '../types';
import { formatDateNumeric } from '../lib/dates';
import { eventTitle } from '../lib/texts';
import { Icon } from './Icon';
import { Segmented } from './ui';

// Karten-Tabelle: sortieren (meiste Karten, Rot zuerst, A–Z) und je Spieler die Spiele aufklappen,
// in denen er Karten bekommen hat – mit Link zum Spiel. Genutzt auf der Karten-Seite und in der Auswertung.

type Sort = 'most' | 'severe' | 'name';
export const cardSum = (s: CardCount) => s.yellow + s.yellowRed + s.red;

/** Spiele eines Spielers mit Karten (gewählte Wettbewerbe, Zeitraum), älteste zuerst */
export function cardGamesOf(pid: string, events: TeamEvent[], types: string[], from: string, to: string) {
  return events
    .filter((e) => types.includes(e.type) && e.date >= from && e.date < to)
    .map((e) => ({ e, m: e.scorers?.[pid] }))
    .filter((x) => x.m && (x.m.yellow || x.m.yellowRed || x.m.red))
    .sort((a, b) => a.e.date.localeCompare(b.e.date));
}

export function CardRanking({
  rows,
  events,
  types,
  from,
  to,
  showZero = false,
}: {
  rows: { p: Player; s: CardCount }[];
  events: TeamEvent[];
  types: string[];
  from: string;
  to: string;
  /** Spieler ohne Karten (ausgegraut) am Ende mit anzeigen */
  showZero?: boolean;
}) {
  const { go } = useNav();
  const [sort, setSort] = useState<Sort>('most');
  const [all, setAll] = useState(false);
  const [open, setOpen] = useState<string[]>([]);

  const list = useMemo(() => {
    const byName = (a: { p: Player }, b: { p: Player }) => a.p.name.localeCompare(b.p.name, 'de');
    const severe = (a: { s: CardCount }, b: { s: CardCount }) => b.s.red - a.s.red || b.s.yellowRed - a.s.yellowRed || b.s.yellow - a.s.yellow;
    const withCards = rows
      .filter((x) => cardSum(x.s) > 0)
      .map((x) => ({ ...x, games: cardGamesOf(x.p.id, events, types, from, to) }))
      .sort((a, b) => (sort === 'name' ? byName(a, b) : sort === 'severe' ? severe(a, b) || byName(a, b) : cardSum(b.s) - cardSum(a.s) || severe(a, b) || byName(a, b)));
    const zero = showZero ? rows.filter((x) => cardSum(x.s) === 0).sort(byName) : [];
    return { withCards, zero };
  }, [rows, events, types.join(), from, to, sort, showZero]);

  const sum = rows.reduce((a, r) => ({ yellow: a.yellow + r.s.yellow, yellowRed: a.yellowRed + r.s.yellowRed, red: a.red + r.s.red }), { yellow: 0, yellowRed: 0, red: 0 });
  const toggle = (id: string) => setOpen((o) => (o.includes(id) ? o.filter((x) => x !== id) : [...o, id]));
  const same = (a: CardCount, b: CardCount) => (sort === 'most' ? cardSum(a) === cardSum(b) : a.red === b.red && a.yellowRed === b.yellowRed && a.yellow === b.yellow);
  const { withCards, zero } = list;

  return (
    <>
      {withCards.length > 0 && (
        <div className="toolbar card-tools">
          <Segmented
            label="Sortierung"
            value={sort}
            onChange={setSort}
            options={[
              { value: 'most', label: 'Meiste Karten' },
              { value: 'severe', label: 'Rot zuerst' },
              { value: 'name', label: 'A–Z' },
            ]}
          />
          <label className="check small">
            <input type="checkbox" checked={all} onChange={(x) => setAll(x.target.checked)} />
            Spiele bei allen anzeigen
          </label>
        </div>
      )}
      <div className="table-wrap">
        <table className="data cards-table">
          <thead>
            <tr>
              <th>Spieler</th>
              <th className="c">
                <span className="card-ico card-y" title="Gelb" /> <span className="hide-sm">Gelb</span>
              </th>
              <th className="c">
                <span className="card-ico card-yr" title="Gelb-Rot" /> <span className="hide-sm">Gelb-Rot</span>
              </th>
              <th className="c">
                <span className="card-ico card-r" title="Rot" /> <span className="hide-sm">Rot</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {withCards.map(({ p, s, games }, i) => {
              const isOpen = all || open.includes(p.id);
              const rank = sort === 'name' ? null : i > 0 && same(withCards[i - 1].s, s) ? '' : `${i + 1}.`;
              const n = cardSum(s);
              return (
                <Fragment key={p.id}>
                  <tr className={'card-row' + (isOpen ? ' open' : '')} onClick={() => toggle(p.id)} style={{ cursor: 'pointer' }} aria-expanded={isOpen}>
                    <td className="name">
                      {rank !== null && <span className="card-rank">{rank}</span>}
                      {p.name}
                      <span className="card-count small muted hide-sm">
                        {' '}
                        · {n} {n === 1 ? 'Karte' : 'Karten'}
                      </span>
                      <Icon name="chevronDown" size={16} className={'card-chev' + (isOpen ? ' flip' : '')} />
                    </td>
                    <td className="c num strong">{s.yellow || <span className="muted">–</span>}</td>
                    <td className="c num strong">{s.yellowRed || <span className="muted">–</span>}</td>
                    <td className="c num strong">{s.red || <span className="muted">–</span>}</td>
                  </tr>
                  {isOpen && (
                    <tr className="card-games">
                      <td colSpan={4}>
                        {games.length === 0 ? (
                          <span className="small muted">Keine Spiele mit Karten gefunden.</span>
                        ) : (
                          <ul>
                            {games.map(({ e, m }) => (
                              <li key={e.id}>
                                <button
                                  className="card-game"
                                  onClick={(ev) => {
                                    ev.stopPropagation();
                                    go({ tab: 'events', eventId: e.id });
                                  }}
                                >
                                  <span className="card-game-icons">
                                    {Array.from({ length: m!.yellow || 0 }, (_, k) => (
                                      <i key={`y${k}`} className="card-ico card-y" title="Gelb" />
                                    ))}
                                    {m!.yellowRed ? <i className="card-ico card-yr" title="Gelb-Rot" /> : null}
                                    {m!.red ? <i className="card-ico card-r" title="Rot" /> : null}
                                  </span>
                                  <span className="num">{formatDateNumeric(e.date).slice(0, 6)}</span>
                                  <span className="grow">
                                    {eventTitle(e)}
                                    {types.length > 1 && <span className="muted hide-sm"> · {TYPE_LABEL[e.type]}</span>}
                                    {types.length > 1 && e.type === 'cup' && <span className="muted show-sm"> · Pokal</span>}
                                  </span>
                                  {e.result && <span className="num muted hide-sm">{e.result}</span>}
                                  <Icon name="chevronRight" size={16} className="muted" />
                                </button>
                              </li>
                            ))}
                          </ul>
                        )}
                        <button
                          className="link-btn small"
                          onClick={(ev) => {
                            ev.stopPropagation();
                            go({ tab: 'team', playerId: p.id });
                          }}
                        >
                          Zum Spieler
                        </button>
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
            {zero.map(({ p }) => (
              <tr key={p.id} className="row-dim">
                <td className="name">
                  <button className="fee-name" onClick={() => go({ tab: 'team', playerId: p.id })}>
                    {p.name}
                  </button>
                </td>
                <td className="c muted">–</td>
                <td className="c muted">–</td>
                <td className="c muted">–</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td className="name">Gesamt</td>
              <td className="c num strong">{sum.yellow}</td>
              <td className="c num strong">{sum.yellowRed}</td>
              <td className="c num strong">{sum.red}</td>
            </tr>
          </tfoot>
        </table>
      </div>
    </>
  );
}
