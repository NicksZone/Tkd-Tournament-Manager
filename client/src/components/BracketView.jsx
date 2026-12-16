import { useState, useEffect, useCallback, useRef } from 'react';
import { getTournamentMatches, setMatchWinner, updateMatch } from '../services/api';
import { useAuth } from '../context/AuthContext';
import './BracketView.css';

const ROUND_ORDER = {
  'Round of 64': 0, 'Round of 32': 1, 'Round of 16': 2,
  'Quarterfinal': 3, 'Semifinal': 4, 'Final': 5
};
function getRoundIdx(name) { return ROUND_ORDER[name] ?? 99; }

const SLOT_H = 76;      // ≈ card height — used to center each card on its connector attach point
const SLOT_GAP = 14;
const ROW_PITCH = 130;  // vertical distance between adjacent matches — spacing only (fills the page taller)
const CONN_W = 44;
const MATCH_W = 200;
const LABEL_H = 22;

const FIRST_CENTER = LABEL_H + SLOT_GAP + SLOT_H / 2;

const CONN_STROKE = "#9aa1ab";
const CONN_W_STROKE = 1.6;

// SVG connectors, using each match's real Y (from yById). Because every parent
// sits at the midpoint of its two feeders, the elbow's centre lines up exactly
// with the parent, so the tree reads correctly at any depth.
// side: 'left' feeders enter at x=0 and reach the parent at x=CONN_W; 'right' mirrors.
function Connectors({ fromMatches, toMatches, yById, treeH, side }) {
  if (!fromMatches.length || !toMatches.length) return null;
  const left = side === 'left';
  const outer = left ? 0 : CONN_W;      // where the two feeder lines start
  const inner = left ? CONN_W : 0;      // where they reach the parent match
  const mx = left ? CONN_W * 0.55 : CONN_W * 0.45;
  const line = (key, x1, y1, x2, y2) => (
    <line key={key} x1={x1} y1={y1} x2={x2} y2={y2} stroke={CONN_STROKE} strokeWidth={CONN_W_STROKE} strokeLinecap="round" />
  );
  const oneToOne = fromMatches.length === toMatches.length;
  return (
    <svg width={CONN_W} height={treeH} style={{ minWidth: CONN_W, overflow: 'visible' }}>
      {oneToOne
        /* single feeder → parent (semifinal → final): straight line at its Y */
        ? fromMatches.map((m, i) => { const y = yById[m.id]; return line(i, outer, y, inner, y); })
        /* each pair of feeders merges into one parent: elbow */
        : toMatches.map((t, i) => {
            const yA = yById[fromMatches[i * 2]?.id];
            const yB = yById[fromMatches[i * 2 + 1]?.id];
            const yT = yById[t.id];
            return (
              <g key={i}>
                {line('a', outer, yA, mx, yA)}
                {line('b', outer, yB, mx, yB)}
                {line('v', mx, yA, mx, yB)}
                {line('t', mx, yT, inner, yT)}
              </g>
            );
          })}
    </svg>
  );
}

// ── Single match card, absolutely positioned ──
function MatchCard({ match, y, isStaff, editing, participants, usedElsewhere, isFirstRound, onWin, onUndo, onChangeAthlete, onFightNumber }) {
  // A first-round empty slot is a genuine BYE; an empty slot in a later round is
  // just waiting for its feeder match to be decided.
  const emptyLabel = isFirstRound ? 'BYE' : 'TBD';
  const slot1Name = match.athlete1_first_name ? `${match.athlete1_first_name} ${match.athlete1_last_name || ''}` : emptyLabel;
  const slot2Name = match.athlete2_first_name ? `${match.athlete2_first_name} ${match.athlete2_last_name || ''}` : emptyLabel;

  const buildOptions = (currentSlotId) => {
    const exclude = new Set(usedElsewhere || []);
    if (currentSlotId) exclude.delete(currentSlotId); // allow keeping current
    const opts = [{ id: null, label: 'BYE' }];
    for (const p of (participants || [])) {
      if (!exclude.has(p.id) || p.id === currentSlotId) {
        opts.push({ id: p.id, label: `${p.first_name} ${p.last_name}` });
      }
    }
    return opts;
  };

  return (
    <div className="bracket-match" style={{ position: 'absolute', top: y - SLOT_H / 2, left: 0, right: 0 }}>
      {/* Slot 1 */}
      <div className={`bracket-slot ${match.winner_id != null && match.winner_id === match.athlete1_id ? 'winner' : ''}`}>
        {editing ? (
          <select
            className="form-select form-select-sm py-0"
            style={{ fontSize: '0.7rem' }}
            value={match.athlete1_id || ''}
            onChange={e => onChangeAthlete(match.id, 'athlete1_id', e.target.value ? parseInt(e.target.value) : null)}
          >
            {buildOptions(match.athlete1_id).map(o => (
              <option key={o.id ?? 'bye1'} value={o.id ?? ''}>{o.label}</option>
            ))}
          </select>
        ) : (
          <>
            {match.athlete1_id && match.athlete1_seed != null && <span className="seed">{match.athlete1_seed}</span>}
            <span className="name">{match.athlete1_id ? slot1Name : <span className="by">{emptyLabel}</span>}</span>
            <span className="rank">{match.athlete1_ranking != null ? `#${match.athlete1_ranking}` : ''}</span>
            {match.athlete1_id && !match.winner_id && isStaff && (
              <button className="btn btn-outline-success btn-sm win-btn" onClick={() => onWin(match.id, match.athlete1_id)}>W</button>
            )}
          </>
        )}
      </div>
      {/* Slot 2 */}
      <div className={`bracket-slot ${match.winner_id != null && match.winner_id === match.athlete2_id ? 'winner' : ''}`}>
        {editing ? (
          <select
            className="form-select form-select-sm py-0"
            style={{ fontSize: '0.7rem' }}
            value={match.athlete2_id || ''}
            onChange={e => onChangeAthlete(match.id, 'athlete2_id', e.target.value ? parseInt(e.target.value) : null)}
          >
            {buildOptions(match.athlete2_id).map(o => (
              <option key={o.id ?? 'bye2'} value={o.id ?? ''}>{o.label}</option>
            ))}
          </select>
        ) : (
          <>
            {match.athlete2_id && match.athlete2_seed != null && <span className="seed">{match.athlete2_seed}</span>}
            <span className="name">{match.athlete2_id ? slot2Name : <span className="by">{emptyLabel}</span>}</span>
            <span className="rank">{match.athlete2_ranking != null ? `#${match.athlete2_ranking}` : ''}</span>
            {match.athlete2_id && !match.winner_id && isStaff && (
              <button className="btn btn-outline-success btn-sm win-btn" onClick={() => onWin(match.id, match.athlete2_id)}>W</button>
            )}
          </>
        )}
      </div>
      <div className="bracket-match-footer">
        {editing ? (
          <input
            className="form-control form-control-sm py-0"
            style={{ fontSize: '0.65rem', width: 80 }}
            value={match.fight_number || ''}
            onChange={e => onFightNumber(match.id, e.target.value ? parseInt(e.target.value) : null)}
            placeholder="Fight #"
          />
        ) : (
          <span>{match.fight_number ? `Fight #${match.fight_number}` : ''}</span>
        )}
        {match.winner_id ? (
          <span className="d-flex align-items-center gap-1">
            <span className="text-success small">✓ {match.winner_first_name}</span>
            {isStaff && (
              <button className="btn btn-outline-warning btn-sm py-0 px-1" style={{fontSize:'0.55rem'}} onClick={() => onUndo(match.id, match.winner_id)} title="Undo winner">↩</button>
            )}
          </span>
        ) : null}
      </div>
    </div>
  );
}

// ── Round column (matches positioned vertically) ──
function RoundColumn({ roundName, matches, treeH, isRight, yById, isStaff, editing, participants, allMatches, onWin, onUndo, onChangeAthlete, onFightNumber }) {
  const allUsed = new Set();
  const fedIds = new Set();
  for (const m of (allMatches || matches)) {
    if (m.athlete1_id) allUsed.add(m.athlete1_id);
    if (m.athlete2_id) allUsed.add(m.athlete2_id);
    if (m.next_match_id) fedIds.add(m.next_match_id); // matches that receive a feeder
  }
  return (
    <div className="bracket-round" style={{ width: MATCH_W, minWidth: MATCH_W, position: 'relative', height: treeH }}>
      <div className="bracket-round-label" style={{ position: 'absolute', top: 2, left: 0, right: 0, textAlign: isRight ? 'right' : 'left' }}>{roundName}</div>
      {matches.map((match) => (
        <MatchCard key={match.id} match={match} y={yById[match.id]}
          isStaff={isStaff} editing={editing} participants={participants}
          usedElsewhere={allUsed} isFirstRound={!fedIds.has(match.id)}
          onWin={onWin} onUndo={onUndo} onChangeAthlete={onChangeAthlete} onFightNumber={onFightNumber} />
      ))}
    </div>
  );
}

// ── One bracket group = a two-sided tree ──
function BracketGroup({ groupKey, matches, groupLabel, isStaff, onWin, onRefresh }) {
  const [editing, setEditing] = useState(false);
  const [participants, setParticipants] = useState([]);

  const roundsMap = {};
  matches.forEach(m => {
    if (!roundsMap[m.round]) roundsMap[m.round] = [];
    roundsMap[m.round].push(m);
  });
  const roundNames = Object.keys(roundsMap).sort((a, b) => getRoundIdx(a) - getRoundIdx(b));

  // Final = 1 match, name contains "final"
  const finalName = roundNames.find(r => r.toLowerCase().includes('final') && roundsMap[r].length === 1);
  const otherRounds = roundNames.filter(r => r !== finalName);

  const splitRound = (rName) => {
    const ms = roundsMap[rName] || [];
    const mid = Math.ceil(ms.length / 2);
    return { left: ms.slice(0, mid), right: ms.slice(mid) };
  };

  // Left side: outer → inner
  const leftRounds = otherRounds.map(r => ({ name: r, matches: splitRound(r).left })).filter(r => r.matches.length);
  // Right side: inner → outer
  const rightRounds = [...otherRounds].reverse().map(r => ({ name: r, matches: splitRound(r).right })).filter(r => r.matches.length);

  const finalMatch = finalName ? roundsMap[finalName][0] : null;
  const matLabel = matches[0]?.mat ? ` · Mat ${matches[0].mat}` : '';

  // Build display title from groupLabel
  let displayTitle = groupKey;
  if (groupLabel) {
    const gender = groupLabel.gender ? groupLabel.gender.charAt(0).toUpperCase() + groupLabel.gender.slice(1) : '';
    const parts = [gender, groupLabel.category, groupLabel.weight ? `(${groupLabel.weight} kg)` : '', groupLabel.ageGroup].filter(Boolean);
    displayTitle = parts.join(' ');
  }

  const maxM = Math.max(...leftRounds.map(r => r.matches.length), ...rightRounds.map(r => r.matches.length), 1);
  // Card centering uses SLOT_H; between-match spacing uses ROW_PITCH (separate concerns).
  const treeH = LABEL_H + SLOT_H + Math.max(0, maxM - 1) * ROW_PITCH + 2 * SLOT_GAP + 8;

  // Explicit Y per match: outermost round evenly spaced by ROW_PITCH, then every
  // inner match centred on the midpoint of its two feeders (proper bracket layout).
  const yById = {};
  const layoutSide = (roundsOuterToInner) => {
    if (!roundsOuterToInner.length) return;
    roundsOuterToInner[0].matches.forEach((m, i) => { yById[m.id] = FIRST_CENTER + i * ROW_PITCH; });
    for (let r = 1; r < roundsOuterToInner.length; r++) {
      const prev = roundsOuterToInner[r - 1].matches;
      roundsOuterToInner[r].matches.forEach((m, i) => {
        const y1 = prev[i * 2] ? yById[prev[i * 2].id] : null;
        const y2 = prev[i * 2 + 1] ? yById[prev[i * 2 + 1].id] : null;
        yById[m.id] = (y1 != null && y2 != null) ? (y1 + y2) / 2 : (y1 ?? y2 ?? FIRST_CENTER);
      });
    }
  };
  layoutSide(leftRounds);                   // already outer → inner
  layoutSide([...rightRounds].reverse());   // rightRounds is inner → outer
  if (finalMatch) {
    const lsf = leftRounds.length ? leftRounds[leftRounds.length - 1].matches[0] : null;
    const rsf = rightRounds.length ? rightRounds[0].matches[0] : null;
    const a = lsf ? yById[lsf.id] : null, b = rsf ? yById[rsf.id] : null;
    yById[finalMatch.id] = (a != null && b != null) ? (a + b) / 2 : (a ?? b ?? treeH / 2);
  }

  // Per-bracket fit-to-page print scaling. A fixed scale clips big brackets and
  // wastes space on small ones, so measure the real tree and compute a scale
  // that fits the printable landscape page. Consumed only by the @media print CSS.
  const groupRef = useRef(null);
  const treeRef = useRef(null);
  useEffect(() => {
    const compute = () => {
      const el = groupRef.current, tree = treeRef.current;
      if (!el || !tree) return;
      const tw = tree.scrollWidth, th = tree.scrollHeight;
      if (!tw || !th) return;
      // Usable printable landscape area (safe for both A4 and Letter), leaving room
      // for the title. Scale UP to fill the page — capped so a tiny bracket (e.g. a
      // 2-person final) doesn't become one absurd giant card. Applied as `zoom`, so
      // the CSS below just uses flexbox to center it both ways.
      const PAGE_W = 1010, PAGE_H = 680, MAX_ZOOM = 2.6;
      const scale = Math.min(MAX_ZOOM, PAGE_W / tw, PAGE_H / th);
      el.style.setProperty('--print-scale', String(scale));
    };
    compute();
    window.addEventListener('beforeprint', compute);
    return () => window.removeEventListener('beforeprint', compute);
  }, [matches, treeH]);

  const toggleEdit = async () => {
    if (!editing && !participants.length) {
      // Derive participants from current bracket matches
      const seen = new Map();
      for (const m of matches) {
        for (const key of ['athlete1', 'athlete2']) {
          const id = m[`${key}_id`];
          if (id && !seen.has(id)) {
            seen.set(id, {
              id,
              first_name: m[`${key}_first_name`],
              last_name: m[`${key}_last_name`],
            });
          }
        }
      }
      setParticipants([...seen.values()]);
    }
    setEditing(!editing);
  };

  const handleChangeAthlete = async (matchId, field, athleteId) => {
    try {
      await updateMatch(matchId, { [field]: athleteId });
      onRefresh();
    } catch { alert('Failed to update'); }
  };

  const handleFightNumber = async (matchId, num) => {
    try {
      await updateMatch(matchId, { fight_number: num });
      onRefresh();
    } catch { alert('Failed to update'); }
  };

  const handleUndo = async (matchId, oldWinnerId) => {
    try {
      await updateMatch(matchId, { winner_id: null, _oldWinnerId: oldWinnerId });
      onRefresh();
    } catch { alert('Failed to undo'); }
  };

  return (
    <div className="bracket-group" ref={groupRef}>
      <div className="d-flex justify-content-between align-items-center mb-2">
        <h5 className="text-muted mb-0">{displayTitle}{matLabel}</h5>
        {isStaff && (
          <button className={`btn btn-sm ${editing ? 'btn-warning' : 'btn-outline-secondary'}`} onClick={toggleEdit}>
            {editing ? 'Done Editing' : 'Edit'}
          </button>
        )}
      </div>
      <div className="bracket-scroll">
        <div className="bracket-tree" ref={treeRef} style={{ height: treeH, justifyContent: 'center' }}>
        {/* LEFT: outer → inner */}
        {leftRounds.map((round, ri) => (
          <div key={round.name + '-l'} style={{ display: 'flex', alignItems: 'stretch' }}>
            {ri > 0 && <Connectors side="left" fromMatches={leftRounds[ri - 1].matches} toMatches={round.matches} yById={yById} treeH={treeH} />}
            <RoundColumn roundName={round.name} matches={round.matches} treeH={treeH} isRight={false} yById={yById}
              isStaff={isStaff} editing={editing} participants={participants} allMatches={matches}
              onWin={onWin} onUndo={handleUndo} onChangeAthlete={handleChangeAthlete} onFightNumber={handleFightNumber} />
          </div>
        ))}
        {/* Connector: inner-left → final */}
        {leftRounds.length > 0 && finalMatch && (
          <Connectors side="left" fromMatches={leftRounds[leftRounds.length - 1].matches} toMatches={[finalMatch]} yById={yById} treeH={treeH} />
        )}
        {/* CENTER: Final */}
        {finalMatch && (
          <RoundColumn roundName={finalName} matches={[finalMatch]} treeH={treeH} isRight={false} yById={yById}
            isStaff={isStaff} editing={editing} participants={participants} allMatches={matches}
            onWin={onWin} onUndo={handleUndo} onChangeAthlete={handleChangeAthlete} onFightNumber={handleFightNumber} />
        )}
        {/* Connector: final → inner-right */}
        {rightRounds.length > 0 && finalMatch && (
          <Connectors side="right" fromMatches={rightRounds[0].matches} toMatches={[finalMatch]} yById={yById} treeH={treeH} />
        )}
        {/* RIGHT: inner → outer */}
        {rightRounds.map((round, ri) => (
          <div key={round.name + '-r'} style={{ display: 'flex', alignItems: 'stretch' }}>
            <RoundColumn roundName={round.name} matches={round.matches} treeH={treeH} isRight={true} yById={yById}
              isStaff={isStaff} editing={editing} participants={participants} allMatches={matches}
              onWin={onWin} onUndo={handleUndo} onChangeAthlete={handleChangeAthlete} onFightNumber={handleFightNumber} />
            {ri < rightRounds.length - 1 && (
              <Connectors side="right" fromMatches={rightRounds[ri + 1].matches} toMatches={round.matches} yById={yById} treeH={treeH} />
            )}
          </div>
        ))}
      </div>
      </div>
    </div>
  );
}

// ── Main ──
const BracketView = ({ tournamentId, groupKey }) => {
  const { isStaff } = useAuth();
  const [matches, setMatches] = useState([]);
  const [groupLabels, setGroupLabels] = useState({});
  const [loading, setLoading] = useState(true);

  const fetchMatches = useCallback(async () => {
    try {
      const res = await getTournamentMatches(tournamentId);
      let data = res.data.matches || res.data;
      const labels = res.data.groupLabels || {};
      if (groupKey) data = data.filter(m => m.group_key === groupKey);
      setMatches(data);
      setGroupLabels(labels);
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  }, [tournamentId, groupKey]);

  useEffect(() => { fetchMatches(); }, [fetchMatches]);

  const handleWin = async (mid, wid) => {
    try { await setMatchWinner(mid, wid); fetchMatches(); }
    catch { alert('Failed to set winner'); }
  };

  if (loading) return <div className="d-flex justify-content-center mt-5"><div className="spinner-border" /></div>;
  if (!matches.length) return <div className="text-muted text-center mt-5">No bracket generated yet.</div>;

  const groups = {};
  matches.forEach(m => { const k = m.group_key || 'Bracket'; if (!groups[k]) groups[k] = []; groups[k].push(m); });

  return (
    <div className="bracket-container">
      {Object.entries(groups).map(([gk, ms]) => (
        <BracketGroup key={gk} groupKey={gk} matches={ms} groupLabel={groupLabels[gk]} isStaff={isStaff} onWin={handleWin} onRefresh={fetchMatches} />
      ))}
    </div>
  );
};

export default BracketView;