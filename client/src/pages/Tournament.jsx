import { useCallback, useEffect, useState, useMemo, useRef } from "react";
import { useParams, Link, useNavigate } from "react-router-dom"
import { getTournament, getBrackets, getParticipants, setWeightCheck, getAllWeightCategories, generateBrackets, getTournamentResults, finalizeBracket, archiveTournament, setCompetingCategory, getAgeGroups, reclassifyParticipant, regenerateBracket, passAllWeightChecks, deleteTournament, getAthletes, addAthleteToTournament, removeEntry, exportBracketsExcelUrl } from "../services/api";
import { useAuth } from '../context/AuthContext';
import { StatusBadge, formatDate } from '../components/TournamentCard';

function computeAgeGroupId(birthdate, ageGroups) {
  if (!birthdate || !ageGroups?.length) return null;
  const today = new Date();
  const birth = new Date(birthdate);
  let age = today.getFullYear() - birth.getFullYear();
  const m = today.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) age--;
  for (const g of ageGroups) {
    if (age >= (g.min_age ?? 0) && age <= (g.max_age ?? 999)) return g.id;
  }
  return null;
}

const Tournament = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const { isStaff } = useAuth();
    const [tournament, setTournament] = useState(null);
    const [brackets, setBrackets] = useState([]);
    const [participants, setParticipants] = useState([]);
    const [weightCategories, setWeightCategories] = useState([]);
    const [ageGroups, setAgeGroups] = useState([]);
    const [generating, setGenerating] = useState(false);
    const [results, setResults] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    const [filters, setFilters] = useState({ gender: '', weight_category_id: '', weight_check: '' });

    // Tabbed layout: with hundreds of participants, everything on one page is unusable.
    const [activeTab, setActiveTab] = useState(null); // null until data decides the default
    const [nameSearch, setNameSearch] = useState('');
    const [bracketFilter, setBracketFilter] = useState({ gender: '', age_group: '' });

    useEffect(() => {
        Promise.all([
            getTournament(id).then(r => setTournament(r.data)),
            getBrackets(id).then(r => setBrackets(r.data)),
            getAllWeightCategories().then(r => setWeightCategories(r.data)),
            getAgeGroups().then(r => setAgeGroups(r.data)),
            getTournamentResults(id).then(r => setResults(r.data)).catch(() => {}),
        ]).catch(err => { setError('Failed to load'); console.error(err); })
          .finally(() => setLoading(false));
    }, [id]);

    // Default tab: brackets once they exist (event mode), participants before that (setup mode).
    useEffect(() => {
        if (!loading && activeTab === null) {
            setActiveTab(brackets.length ? 'brackets' : 'participants');
        }
    }, [loading, brackets, activeTab]);

    // Filtered categories for a specific athlete (age group + gender)
    const getCategoriesFor = (athlete) => {
        const agId = computeAgeGroupId(athlete.birthdate, ageGroups);
        return weightCategories.filter(cat => {
            const agMatch = agId ? (cat.age_group_id == null || cat.age_group_id === agId) : true;
            const genderMatch = athlete.gender ? cat.gender === athlete.gender : true;
            return agMatch && genderMatch;
        });
    };

    // Fetch participants separately (can be refreshed after weight check)
    const fetchParticipants = useCallback(() => {
        getParticipants(id, filters).then(r => setParticipants(r.data)).catch(console.error);
    }, [id, filters]);
    useEffect(() => { fetchParticipants(); }, [fetchParticipants]);

    const handleWeightCheck = async (entryId, status) => {
        const weight = status === 'passed' ? prompt('Enter actual weight (kg):') : null;
        if (status === 'passed' && weight === null) return;
        try {
            await setWeightCheck(id, entryId, status, weight ? parseFloat(weight) : null);
            fetchParticipants();
        } catch { alert('Failed to update weight check'); }
    };

    const genLock = useRef(false);
    const handleGenerateBrackets = async () => {
        // Ref guard: a fast double-click fires the handler twice before the button
        // visibly disables (state updates are async), which would duplicate brackets.
        if (genLock.current) return;
        const pending = participants.filter(p => p.weight_check_status === 'pending');
        if (pending.length > 0) {
            if (!window.confirm(`${pending.length} athlete(s) still have pending weight checks. Only "passed" athletes will be included. Continue?`)) return;
        }
        genLock.current = true;
        setGenerating(true);
        try {
            await generateBrackets(id);
            const bRes = await getBrackets(id);
            setBrackets(bRes.data);
        } catch (e) { alert(e.response?.data?.error || 'Failed to generate brackets'); }
        finally { genLock.current = false; setGenerating(false); }
    };

    const handleRegenerateBracket = async (groupKey) => {
        if (!window.confirm(
            `Regenerate bracket "${groupKey}"?\n\n` +
            `It will be rebuilt from the category's CURRENT passed athletes. ` +
            `Results in THIS bracket are erased and any points it awarded are reversed. ` +
            `Other brackets are not touched.`
        )) return;
        try {
            const r = await regenerateBracket(id, groupKey);
            alert(r.data.message || 'Bracket regenerated');
            const bRes = await getBrackets(id);
            setBrackets(bRes.data);
            fetchParticipants();
        } catch (e) { alert(e.response?.data?.error || 'Failed to regenerate bracket'); }
    };

    const handlePassAll = async () => {
        const pending = participants.filter(p => p.weight_check_status === 'pending').length;
        if (!window.confirm(`Mark all ${pending} PENDING athlete(s) as passed without recording weights?\n(Testing/setup shortcut — failed and DQ'd athletes are not touched.)`)) return;
        try {
            const r = await passAllWeightChecks(id);
            alert(r.data.message || 'Done');
            fetchParticipants();
        } catch (e) { alert(e.response?.data?.error || 'Failed'); }
    };

    const handleFinalizeBracket = async (groupKey) => {
        if (!window.confirm(`Finalize bracket "${groupKey}" and award points?`)) return;
        try { await finalizeBracket(id, groupKey); alert('Bracket finalized!'); fetchParticipants(); }
        catch { alert('Failed'); }
    };

    const handleArchive = async () => {
        if (!window.confirm('Archive this tournament? It will become read-only.')) return;
        try { await archiveTournament(id); alert('Tournament archived!'); window.location.reload(); }
        catch { alert('Failed'); }
    };

    const handleDelete = async () => {
        const typed = window.prompt(
            `Permanently DELETE "${tournament.name}"?\n\n` +
            `All its brackets, results and participant entries are erased, and any ranking points it awarded are reversed. This cannot be undone.\n\n` +
            `Type DELETE to confirm:`
        );
        if (typed !== 'DELETE') return;
        try {
            await deleteTournament(id);
            alert('Tournament deleted');
            navigate('/tournaments');
        } catch (e) { alert(e.response?.data?.error || 'Failed to delete tournament'); }
    };

    // ── Participant management ──
    const [showAdd, setShowAdd] = useState(false);
    const [allAthletes, setAllAthletes] = useState(null);
    const [athleteSearch, setAthleteSearch] = useState('');

    const toggleAddPanel = async () => {
        if (!showAdd && allAthletes === null) {
            try { const r = await getAthletes(); setAllAthletes(r.data); }
            catch { alert('Failed to load athletes'); return; }
        }
        setShowAdd(!showAdd);
    };

    // Athletes can be entered in SEVERAL divisions, so candidates are no longer
    // filtered out once entered — we show which divisions they're already in and
    // only exclude the divisions they already hold.
    const addCandidates = useMemo(() => {
        if (!allAthletes) return [];
        const q = athleteSearch.trim().toLowerCase();
        if (!q) return [];
        const divisionsByAthlete = new Map();
        for (const p of participants) {
            if (!divisionsByAthlete.has(p.id)) divisionsByAthlete.set(p.id, []);
            divisionsByAthlete.get(p.id).push(p.weight_categories?.name || String(p.weight_category_id));
        }
        return allAthletes
            .filter(a => `${a.first_name} ${a.last_name}`.toLowerCase().includes(q))
            .slice(0, 6)
            .map(a => ({ ...a, existingDivisions: divisionsByAthlete.get(a.id) || [] }));
    }, [allAthletes, athleteSearch, participants]);

    const [addCategoryId, setAddCategoryId] = useState('');

    const handleAddParticipant = async (athlete) => {
        try {
            const r = await addAthleteToTournament(Number(id), athlete.id, addCategoryId || null);
            if (r.data?.message) alert(r.data.message);
            fetchParticipants();
        } catch (e) { alert(e.response?.data?.error || 'Failed to add athlete'); }
    };

    const handleRemoveParticipant = async (p) => {
        const div = p.weight_categories?.name || 'this division';
        if (!window.confirm(
            `Remove ${p.first_name} ${p.last_name} from ${div}?\n\n` +
            `Only this entry is removed — their other divisions (if any) stay. ` +
            `If they are already placed in a bracket, regenerate that bracket (↻) afterwards.`
        )) return;
        try {
            await removeEntry(id, p.entry_id);
            fetchParticipants();
        } catch (e) { alert(e.response?.data?.error || 'Failed to remove entry'); }
    };

    const handleCategoryChange = async (participant, weightCategoryId) => {
        // Confirm when the athlete has already passed — moving them keeps the ✓
        // without a fresh weigh-in for the new category.
        if (participant.weight_check_status === 'passed') {
            const targetName = weightCategoryId
                ? (weightCategories.find(c => String(c.id) === String(weightCategoryId))?.name || 'the selected category')
                : 'their home category';
            const ok = window.confirm(
                `${participant.first_name} ${participant.last_name} already PASSED weigh-in.\n\n` +
                `Move them to ${targetName}? They will stay marked as passed and will NOT be re-weighed for the new category.`
            );
            if (!ok) return; // the controlled <select> reverts on its own
        }
        try { await setCompetingCategory(id, participant.entry_id, weightCategoryId || null); fetchParticipants(); }
        catch (e) { alert(e.response?.data?.error || 'Failed'); }
    };

    // Failed weigh-in → move that entry to a new division after the fee is collected
    const handleReclassify = async (entryId, weightCategoryId) => {
        if (!weightCategoryId) return;
        if (!window.confirm('Confirm the reclassification fee has been collected? This moves the athlete to the new category and resets their weigh-in to pending.')) return;
        try { await reclassifyParticipant(id, entryId, weightCategoryId); fetchParticipants(); }
        catch (e) { alert(e.response?.data?.error || 'Failed to reclassify'); }
    };

    // Filtered weight categories based on participants
    const filteredWeightCategories = useMemo(() => {
        return weightCategories.filter(cat =>
            participants.some(p => String(p.weight_category_id) === String(cat.id))
        );
    }, [weightCategories, participants]);

    // How many divisions each athlete is entered in (>1 gets a ×N badge)
    const entryCountByAthlete = useMemo(() => {
        const m = new Map();
        for (const p of participants) m.set(p.id, (m.get(p.id) || 0) + 1);
        return m;
    }, [participants]);
    const uniqueAthleteCount = entryCountByAthlete.size;

    // Client-side name search on top of the server-side filters
    const shownParticipants = useMemo(() => {
        const q = nameSearch.trim().toLowerCase();
        if (!q) return participants;
        return participants.filter(p => `${p.first_name} ${p.last_name}`.toLowerCase().includes(q));
    }, [participants, nameSearch]);

    // Bracket grid filters (98 brackets is its own scroll problem)
    const shownBrackets = useMemo(() => brackets.filter(b =>
        (!bracketFilter.gender || b.gender === bracketFilter.gender) &&
        (!bracketFilter.age_group || b.age_group === bracketFilter.age_group)
    ), [brackets, bracketFilter]);
    const bracketAgeGroups = useMemo(() => [...new Set(brackets.map(b => b.age_group).filter(Boolean))], [brackets]);

    const finishedResults = (results || []).filter(r => r.champion);

    if (loading) return <div className="container mt-5"><div className="text-center"><div className="spinner-border text-secondary" /></div></div>;
    if (error) return <div className="container mt-5"><div className="alert alert-danger">{error}</div></div>;
    if (!tournament) return <div className="container mt-5"><div className="alert alert-warning">Tournament not found</div></div>;

    return (
        <div className="container mt-4">
            <div className="d-flex flex-wrap justify-content-between align-items-start gap-3 mb-4">
                <div>
                    <div className="d-flex align-items-center gap-2 small text-muted mb-1">
                        <span>{formatDate(tournament.date)}{tournament.location ? ` · ${tournament.location}` : ''}</span>
                        <StatusBadge status={tournament.status} />
                    </div>
                    <h2 className="mb-1">{tournament.name}</h2>
                    <div className="small text-muted">
                        Placement points: 1st {tournament.first_place_points} · 2nd {tournament.second_place_points} · 3rd {tournament.third_place_points}
                    </div>
                </div>
                {isStaff && (
                    <div className="d-flex gap-2 flex-wrap">
                        {tournament.status !== 'completed' && <>
                            <Link to={`/admin/tournament/${id}/config`} className="btn btn-outline-secondary btn-sm">Configure</Link>
                            <Link to={`/admin/tournament/${id}/create-bracket`} className="btn btn-outline-secondary btn-sm">Add bracket</Link>
                            <button className="btn btn-primary btn-sm" onClick={handleGenerateBrackets} disabled={generating}>
                                {generating ? 'Generating…' : 'Generate brackets'}
                            </button>
                            <button className="btn btn-outline-secondary btn-sm" onClick={handleArchive}>Archive</button>
                        </>}
                        <button className="btn btn-outline-danger btn-sm" onClick={handleDelete} title="Permanently delete this tournament">
                            Delete
                        </button>
                    </div>
                )}
            </div>

            {/* Section tabs — with 500+ athletes, one long page is unusable */}
            <ul className="nav nav-tabs mb-3">
                <li className="nav-item">
                    <button className={`nav-link ${activeTab === 'participants' ? 'active' : ''}`} onClick={() => setActiveTab('participants')}>
                        Participants <span className="badge bg-secondary ms-1">{participants.length}</span>
                    </button>
                </li>
                <li className="nav-item">
                    <button className={`nav-link ${activeTab === 'brackets' ? 'active' : ''}`} onClick={() => setActiveTab('brackets')}>
                        Brackets <span className="badge bg-secondary ms-1">{brackets.length}</span>
                    </button>
                </li>
                {finishedResults.length > 0 && (
                    <li className="nav-item">
                        <button className={`nav-link ${activeTab === 'results' ? 'active' : ''}`} onClick={() => setActiveTab('results')}>
                            Results <span className="badge bg-secondary ms-1">{finishedResults.length}</span>
                        </button>
                    </li>
                )}
            </ul>

            {/* Participants */}
            {activeTab === 'participants' && (
            <div className="card shadow-sm border-0 mb-4">
                <div className="card-header d-flex justify-content-between align-items-center">
                    <strong>
                        Entries ({participants.length})
                        {uniqueAthleteCount !== participants.length && (
                            <span className="text-muted fw-normal"> · {uniqueAthleteCount} athletes</span>
                        )}
                    </strong>
                    <div className="d-flex gap-2 align-items-center">
                        <span className="badge bg-success">{participants.filter(p => p.weight_check_status === 'passed').length} passed</span>
                        <span className="badge bg-danger">{participants.filter(p => p.weight_check_status === 'failed').length} failed</span>
                        <span className="badge bg-secondary">{participants.filter(p => p.weight_check_status === 'pending').length} pending</span>
                        {isStaff && tournament.status !== 'completed' && participants.some(p => p.weight_check_status === 'pending') && (
                            <button className="btn btn-outline-success btn-sm" onClick={handlePassAll} title="Testing/setup shortcut: pass every pending athlete">
                                Pass all pending
                            </button>
                        )}
                        {isStaff && tournament.status !== 'completed' && (
                            <button className={`btn btn-sm ${showAdd ? 'btn-secondary' : 'btn-outline-primary'}`} onClick={toggleAddPanel}>
                                {showAdd ? 'Close' : 'Add athlete'}
                            </button>
                        )}
                    </div>
                </div>
                {/* Filters */}
                <div className="card-body border-bottom">
                    <div className="row g-2">
                        <div className="col-md-3">
                            <input className="form-control form-control-sm" placeholder="Search name"
                                   value={nameSearch} onChange={e => setNameSearch(e.target.value)} />
                        </div>
                        <div className="col-md-2">
                            <select className="form-select form-select-sm" value={filters.gender} onChange={e => setFilters(p => ({...p, gender: e.target.value}))}>
                                <option value="">All Genders</option>
                                <option value="male">Male</option>
                                <option value="female">Female</option>
                            </select>
                        </div>
                        <div className="col-md-3">
                            <select className="form-select form-select-sm" value={filters.weight_category_id} onChange={e => setFilters(p => ({...p, weight_category_id: e.target.value}))}>
                                <option value="">All Weights</option>
                                {filteredWeightCategories.map(cat => (
                                    <option key={cat.id} value={cat.id}>{cat.name} ({cat.weight}kg)</option>
                                ))}
                            </select>
                        </div>
                        <div className="col-md-2">
                            <select className="form-select form-select-sm" value={filters.weight_check} onChange={e => setFilters(p => ({...p, weight_check: e.target.value}))}>
                                <option value="">All Status</option>
                                <option value="passed">Passed</option>
                                <option value="failed">Failed</option>
                                <option value="pending">Pending</option>
                            </select>
                        </div>
                        <div className="col-md-2 d-flex align-items-center">
                            <small className="text-muted">showing {shownParticipants.length} of {participants.length}</small>
                        </div>
                    </div>
                </div>
                {showAdd && (
                    <div className="card-body border-bottom bg-light">
                        <div className="d-flex align-items-center gap-2 mb-2 flex-wrap">
                            <input className="form-control form-control-sm" style={{ maxWidth: 260 }} autoFocus
                                   placeholder="Search athlete by name…"
                                   value={athleteSearch} onChange={e => setAthleteSearch(e.target.value)} />
                            <select className="form-select form-select-sm" style={{ maxWidth: 240 }}
                                    value={addCategoryId} onChange={e => setAddCategoryId(e.target.value)}>
                                <option value="">Division: athlete's own weight</option>
                                {weightCategories.map(cat => (
                                    <option key={cat.id} value={cat.id}>{cat.name} ({cat.weight}kg) · {cat.gender}</option>
                                ))}
                            </select>
                        </div>
                        <small className="text-muted d-block mb-2">
                            Pick a division to enter an athlete in a <strong>second</strong> weight class — the same athlete can be entered more than once.
                            New entries start pending; pass the weigh-in, then regenerate that bracket (↻).
                        </small>
                        {!athleteSearch.trim() ? (
                            <small className="text-muted">Type a name to search.</small>
                        ) : addCandidates.length === 0 ? (
                            <small className="text-muted">No athletes match “{athleteSearch}”.</small>
                        ) : (
                            <div className="d-flex flex-wrap gap-2">
                                {addCandidates.map(a => (
                                    <button key={a.id} type="button" className="btn btn-sm btn-outline-primary"
                                            onClick={() => handleAddParticipant(a)}
                                            title={a.existingDivisions.length
                                                ? `Already in: ${a.existingDivisions.join(', ')}`
                                                : `Add ${a.first_name} ${a.last_name}`}>
                                        + {a.first_name} {a.last_name}
                                        <span className="text-muted ms-1">
                                            {a.gender === 'female' ? '♀' : '♂'} {a.weight_categories?.name || '—'}
                                        </span>
                                        {a.existingDivisions.length > 0 && (
                                            <span className="badge bg-info text-dark ms-1">in {a.existingDivisions.length}</span>
                                        )}
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>
                )}
                <div className="table-responsive" style={{ maxHeight: '65vh', overflowY: 'auto' }}>
                    <table className="table table-hover mb-0 align-middle">
                        <thead className="table-light sticky-top">
                            <tr>
                                <th>Name</th>
                                <th>Gender</th>
                                <th>Weight Cat.</th>
                                <th>Next Fight</th>
                                <th>Weight Check</th>
                                {isStaff && <th className="text-end">Action</th>}
                            </tr>
                        </thead>
                        <tbody>
                            {shownParticipants.length === 0 ? (
                                <tr><td colSpan={isStaff ? 6 : 5} className="text-center text-muted py-3">{participants.length ? 'No athletes match the search/filters' : 'No participants yet'}</td></tr>
                            ) : shownParticipants.map(p => (
                                <tr key={p.entry_id}>
                                    <td>
                                        <Link to={`/athletes/${p.id}`}>
                                            {p.first_name} {p.last_name}
                                            {p.clubs?.name ? ` [${p.clubs.name}]` : ''}
                                        </Link>
                                        {entryCountByAthlete.get(p.id) > 1 && (
                                            <span className="badge bg-info text-dark ms-1"
                                                  title={`Competing in ${entryCountByAthlete.get(p.id)} divisions`}>
                                                ×{entryCountByAthlete.get(p.id)}
                                            </span>
                                        )}
                                    </td>
                                    <td>{p.gender}</td>
                                    <td>{p.weight_categories?.name || '—'} ({p.weight_categories?.weight}kg)
                                        {isStaff && tournament.status !== 'completed' && p.weight_check_status !== 'failed' && (
                                            <select className="form-select form-select-sm mt-1" style={{width:'auto'}}
                                                value={p.weight_category_id || ''}
                                                onChange={e => handleCategoryChange(p, e.target.value)}>
                                                {getCategoriesFor(p).map(cat => (
                                                    <option key={cat.id} value={cat.id}>{cat.name} ({cat.weight}kg)</option>
                                                ))}
                                            </select>
                                        )}
                                        {isStaff && tournament.status !== 'completed' && p.weight_check_status === 'failed' && (
                                            <select className="form-select form-select-sm mt-1 border-warning text-warning-emphasis" style={{width:'auto'}}
                                                value=""
                                                onChange={e => handleReclassify(p.entry_id, e.target.value)}>
                                                <option value="">↕ Reclassify (fee)…</option>
                                                {getCategoriesFor(p).map(cat => (
                                                    <option key={cat.id} value={cat.id}>{cat.name} ({cat.weight}kg)</option>
                                                ))}
                                            </select>
                                        )}
                                    </td>
                                    <td>
                                        {p.next_fight_number != null ? (
                                            <Link to={`/brackets/${id}/${encodeURIComponent(p.next_fight_group)}`}
                                                  className="badge bg-primary text-decoration-none"
                                                  title={`Open bracket ${p.next_fight_group}`}>
                                                Fight #{p.next_fight_number}
                                            </Link>
                                        ) : (
                                            <span className="text-muted">—</span>
                                        )}
                                    </td>
                                    <td>
                                        {p.weight_check_status === 'passed' && <span className="badge bg-success-subtle text-success-emphasis">{p.actual_weight ? `Passed · ${p.actual_weight} kg` : 'Passed'}</span>}
                                        {p.weight_check_status === 'failed' && <span className="badge bg-danger-subtle text-danger-emphasis">{p.actual_weight ? `Failed · ${p.actual_weight} kg` : 'Failed'}</span>}
                                        {p.weight_check_status === 'disqualified' && <span className="badge bg-dark">⊘ DQ</span>}
                                        {p.weight_check_status === 'pending' && <span className="badge bg-secondary">Pending</span>}
                                        {p.reclassification_fee_paid && <span className="badge bg-warning text-dark ms-1" title="Reclassified after a failed weigh-in — fee collected">↕ fee paid</span>}
                                    </td>
                                    {isStaff && tournament.status !== 'completed' && (
                                        <td className="text-end">
                                            <button className="btn btn-success btn-sm me-1" onClick={() => handleWeightCheck(p.entry_id, 'passed')}>Pass</button>
                                            <button className="btn btn-outline-danger btn-sm me-1" onClick={() => handleWeightCheck(p.entry_id, 'failed')}>Fail</button>
                                            <button className="btn btn-outline-dark btn-sm me-1" onClick={() => handleWeightCheck(p.entry_id, 'disqualified')}>DQ</button>
                                            <button className="btn btn-outline-secondary btn-sm" title="Remove this division entry"
                                                    onClick={() => handleRemoveParticipant(p)}>Remove</button>
                                        </td>
                                    )}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>

            )}

            {/* Brackets */}
            {activeTab === 'brackets' && (
            <div className="card shadow-sm border-0">
                <div className="card-header d-flex justify-content-between align-items-center flex-wrap gap-2">
                    <strong>Brackets ({shownBrackets.length}{shownBrackets.length !== brackets.length ? ` of ${brackets.length}` : ''})</strong>
                    <div className="d-flex gap-2 align-items-center">
                        <select className="form-select form-select-sm" style={{ width: 'auto' }} value={bracketFilter.gender}
                                onChange={e => setBracketFilter(f => ({ ...f, gender: e.target.value }))}>
                            <option value="">All Genders</option>
                            <option value="male">Male</option>
                            <option value="female">Female</option>
                        </select>
                        {bracketAgeGroups.length > 1 && (
                            <select className="form-select form-select-sm" style={{ width: 'auto' }} value={bracketFilter.age_group}
                                    onChange={e => setBracketFilter(f => ({ ...f, age_group: e.target.value }))}>
                                <option value="">All Age Groups</option>
                                {bracketAgeGroups.map(ag => <option key={ag} value={ag}>{ag}</option>)}
                            </select>
                        )}
                        {brackets.length > 0 && (
                            <>
                                <Link to={`/brackets/${id}`} target="_blank" rel="noopener noreferrer"
                                      className="btn btn-outline-secondary btn-sm">
                                    Print all brackets
                                </Link>
                                <a href={exportBracketsExcelUrl(id)} className="btn btn-outline-success btn-sm"
                                   title="Download all brackets as an Excel file in the federation template">
                                    Export to Excel
                                </a>
                            </>
                        )}
                    </div>
                </div>
                <div className="card-body">
                    {brackets.length === 0 ? (
                        <p className="text-muted mb-0">No brackets configured yet.</p>
                    ) : shownBrackets.length === 0 ? (
                        <p className="text-muted mb-0">No brackets match the filters.</p>
                    ) : (
                        <div className="row g-3">
                            {shownBrackets.map((bracket) => {
                                const genderLabel = bracket.gender ? bracket.gender.charAt(0).toUpperCase() + bracket.gender.slice(1) : '';
                                // Category names usually already start with the age group ("Junior -63"), so don't repeat it
                                const showAge = bracket.age_group && !String(bracket.weight_category || '').startsWith(bracket.age_group);
                                const title = [bracket.weight_category, bracket.weight ? `(${bracket.weight} kg)` : '', showAge ? bracket.age_group : ''].filter(Boolean).join(' ');
                                const subtitle = [genderLabel, bracket.mat ? `Mat ${bracket.mat}` : ''].filter(Boolean).join(' · ');
                                return (
                                <div className="col-sm-6 col-md-4 col-lg-3" key={bracket.group_key}>
                                    <div className="card h-100">
                                        <Link to={`/brackets/${id}/${encodeURIComponent(bracket.group_key)}`} className="text-decoration-none">
                                            <div className="card-body">
                                                <h6 className="card-title text-primary fw-semibold mb-1">{title || bracket.group_key}</h6>
                                                <small className="text-muted">{subtitle}</small>
                                            </div>
                                        </Link>
                                        <div className="card-footer bg-transparent border-top-0 pt-0 pb-3 d-flex justify-content-between align-items-center">
                                            <Link to={`/brackets/${id}/${encodeURIComponent(bracket.group_key)}`} className="btn btn-sm btn-outline-primary">View</Link>
                                            {isStaff && tournament.status !== 'completed' && (
                                                <div className="d-flex gap-1">
                                                    <button className="btn btn-sm btn-outline-secondary" title="Regenerate only this bracket from current passed athletes"
                                                            onClick={() => handleRegenerateBracket(bracket.group_key)}>
                                                        ↻
                                                    </button>
                                                    <button className="btn btn-sm btn-outline-warning" onClick={() => handleFinalizeBracket(bracket.group_key)}>
                                                        Finalize
                                                    </button>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                </div>
                                );
                            })}
                        </div>
                    )}
                </div>
            </div>

            )}

            {/* Results */}
            {activeTab === 'results' && finishedResults.length > 0 && (
                <div className="card shadow-sm border-0 mt-4">
                    <div className="card-header"><strong>Results</strong></div>
                    <div className="card-body">
                        {finishedResults.map(r => (
                            <div key={r.group_key} className="mb-3 border rounded p-3">
                                <h6>{r.group_key} {r.mat ? `· Mat ${r.mat}` : ''}</h6>
                                <table className="table table-sm mb-0">
                                    <thead><tr><th>Place</th><th>Athlete</th><th>Points</th></tr></thead>
                                    <tbody>
                                        <tr><td className="place-1">1st</td><td><strong>{r.champion}</strong></td><td>{r.points?.[r.champion] || '—'}</td></tr>
                                        {r.second_place && <tr><td className="place-2">2nd</td><td>{r.second_place}</td><td>{r.points?.[r.second_place] || '—'}</td></tr>}
                                        {r.third_places?.map((tp, i) => (
                                            <tr key={`tp-${i}`}><td className="place-3">3rd</td><td>{tp}</td><td>{r.points?.[tp] || '—'}</td></tr>
                                        ))}
                                        {r.losers?.map((l, i) => (
                                            <tr key={i}><td>—</td><td className="text-muted">{l}</td><td>{r.points?.[l] || '—'}</td></tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
}

export default Tournament;
