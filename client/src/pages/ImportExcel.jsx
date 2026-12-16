import { useState } from 'react';
import api from '../services/api';

const FIELD_LABELS = {
  first_name: 'First Name',
  last_name: 'Last Name',
  birthdate: 'Birthdate',
  weight: 'Weight (kg)',
  club_name: 'Club',
  gender: 'Gender',
};

const DEFAULT_MAPPING = { first_name: 1, last_name: 2, birthdate: 3, weight: 4, club_name: 5, gender: 6 };
const COL_COUNT = 15; // columns A-O

const ImportExcel = () => {
  const [file, setFile] = useState(null);
  const [mapping, setMapping] = useState({ ...DEFAULT_MAPPING });
  const [showMapping, setShowMapping] = useState(false);
  const [athletes, setAthletes] = useState(null);
  const [categories, setCategories] = useState([]);   // all weight categories
  const [clubs, setClubs] = useState([]);               // all clubs
  const [loading, setLoading] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);

  const colLetter = (i) => String.fromCharCode(65 + i); // 0→A, 1→B, ...

  const handleUpload = async (e) => {
    e.preventDefault();
    if (!file) { setError('Select a file'); return; }
    setLoading(true); setError(null); setSuccess(null);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('mapping', JSON.stringify(mapping));
      const res = await api.post('/athletes/import-excel', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      setAthletes(res.data.athletes);
      setCategories(res.data.categories || []);
      setClubs(res.data.clubs || []);
      if (!res.data.athletes?.length) setError('No data found in file');
    } catch (err) {
      setError(err.response?.data?.detail || err.response?.data?.error || 'Upload failed');
    } finally { setLoading(false); }
  };

  const updateField = (index, field, value) => {
    setAthletes(prev => {
      const next = [...prev];
      next[index] = { ...next[index], [field]: value };
      return next;
    });
  };

  const removeAthlete = (index) => {
    setAthletes(prev => prev.filter((_, i) => i !== index));
  };

  const handleConfirm = async () => {
    setConfirming(true); setError(null);
    try {
      await api.post('/athletes/import-excel/confirm', { athletes });
      setSuccess(`Imported ${athletes.length} athletes!`);
      setAthletes(null);
    } catch (err) {
      setError(err.response?.data?.detail || 'Import failed');
    } finally { setConfirming(false); }
  };

  const issueCount = athletes?.filter(a => a.issues?.length).length || 0;

  // Filter categories relevant to an athlete's gender + age group
  const getFilteredCategories = (athlete) => {
    return categories.filter(c =>
      c.gender === athlete.gender &&
      (c.age_group_id === athlete.age_group_id || !athlete.age_group_id)
    );
  };

  return (
    <div className="container mt-4">
      <h3>Import Athletes from Excel</h3>

      {!athletes ? (
        <form onSubmit={handleUpload}>
          {/* Column Mapping */}
          <div className="card mb-3">
            <div className="card-header py-2 d-flex justify-content-between align-items-center"
                 style={{cursor:'pointer'}} onClick={() => setShowMapping(!showMapping)}>
              <span className="fw-bold small">Column mapping</span>
              <span className="text-muted small">{showMapping ? '▲' : '▼'}</span>
            </div>
            {showMapping && (
              <div className="card-body py-2">
                <div className="row g-2">
                  {Object.entries(FIELD_LABELS).map(([field, label]) => (
                    <div key={field} className="col-4 col-md-2">
                      <label className="form-label small mb-1">{label}</label>
                      <select
                        className="form-select form-select-sm"
                        value={mapping[field]}
                        onChange={e => setMapping(prev => ({ ...prev, [field]: parseInt(e.target.value) }))}
                      >
                        {Array.from({ length: COL_COUNT }, (_, i) => (
                          <option key={i} value={i}>{colLetter(i)}</option>
                        ))}
                      </select>
                    </div>
                  ))}
                </div>
                <div className="mt-2 small text-muted">
                  Default: {Object.entries(DEFAULT_MAPPING).map(([f, i]) => `${FIELD_LABELS[f]}=${colLetter(i)}`).join(', ')}
                </div>
              </div>
            )}
          </div>

          <div className="input-group mb-3">
            <input type="file" className="form-control" accept=".xlsx,.xls" onChange={e => setFile(e.target.files[0])} />
            <button className="btn btn-primary" disabled={loading}>{loading ? 'Uploading…' : 'Upload & Preview'}</button>
          </div>
        </form>
      ) : (
        <>
          <div className="d-flex justify-content-between align-items-center mb-3">
            <div>
              <strong>{athletes.length}</strong> athletes found
              {issueCount > 0 && <span className="text-warning ms-2">({issueCount} with issues)</span>}
            </div>
            <div className="d-flex gap-2">
              <button className="btn btn-outline-secondary btn-sm" onClick={() => setAthletes(null)}>Back</button>
              <button className="btn btn-success btn-sm" onClick={handleConfirm} disabled={confirming}>
                {confirming ? 'Importing…' : `Import All (${athletes.length})`}
              </button>
            </div>
          </div>

          <div className="table-responsive" style={{ maxHeight: '60vh', overflowY: 'auto' }}>
            <table className="table table-sm table-hover align-middle">
              <thead className="table-light sticky-top">
                <tr>
                  <th>#</th><th>First Name</th><th>Last Name</th><th>Birthdate</th>
                    <th>Age Group</th><th>Weight (kg)</th><th>Category</th><th>Club</th><th>Gender</th><th>Issues</th><th></th>
                </tr>
              </thead>
              <tbody>
                {athletes.map((a, i) => (
                  <tr key={i} className={a.issues?.length ? 'table-warning' : ''}>
                    <td className="text-muted small">{a._row}</td>
                    <td><input className="form-control form-control-sm" value={a.first_name || ''} onChange={e => updateField(i, 'first_name', e.target.value)} style={{width:100}} /></td>
                    <td><input className="form-control form-control-sm" value={a.last_name || ''} onChange={e => updateField(i, 'last_name', e.target.value)} style={{width:100}} /></td>
                    <td><input className="form-control form-control-sm" value={a.birthdate || ''} onChange={e => updateField(i, 'birthdate', e.target.value)} style={{width:110}} /></td>
                    <td className="small text-muted">{a.age_group_name || '—'}</td>
                    <td className="small">{a.actual_weight != null ? a.actual_weight : '—'}</td>
                    <td>
                      <select className="form-select form-select-sm" value={a.weight_category_id || ''} onChange={e => {
                        const id = e.target.value ? parseInt(e.target.value) : null;
                        const cat = categories.find(c => c.id === id);
                        updateField(i, 'weight_category_id', id);
                        updateField(i, 'weight_category_name', cat ? cat.name : '');
                      }} style={{width:115}}>
                        <option value="">—</option>
                        {getFilteredCategories(a).map(c => (
                          <option key={c.id} value={c.id}>{c.name} ({c.weight} kg)</option>
                        ))}
                        {/* If the matched category isn't in the filtered list, still show it */}
                        {a.weight_category_id && !getFilteredCategories(a).some(c => c.id === a.weight_category_id) && (
                          <option value={a.weight_category_id}>{a.weight_category_name}</option>
                        )}
                      </select>
                    </td>
                    <td>
                      <select className="form-select form-select-sm" value={a.club_id || ''} onChange={e => {
                        const id = e.target.value ? parseInt(e.target.value) : null;
                        const club = clubs.find(c => c.id === id);
                        updateField(i, 'club_id', id);
                        updateField(i, 'club_name', club ? club.name : '');
                      }} style={{width:110}}>
                        <option value="">—</option>
                        {clubs.map(c => (
                          <option key={c.id} value={c.id}>{c.name}</option>
                        ))}
                      </select>
                    </td>
                    <td>
                      <select className="form-select form-select-sm" value={a.gender || ''} onChange={e => updateField(i, 'gender', e.target.value)} style={{width:90}}>
                        <option value="">—</option>
                        <option value="male">Male</option>
                        <option value="female">Female</option>
                      </select>
                    </td>
                    <td className="small">
                      {a.issues?.map((iss, j) => <div key={j} className="text-danger">{iss}</div>)}
                      {!a.issues?.length && <span className="text-success">✓</span>}
                    </td>
                    <td>
                      <button className="btn btn-outline-danger btn-sm" onClick={() => removeAthlete(i)} title="Remove from import">✕</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {error && <div className="alert alert-danger mt-3">{error}</div>}
      {success && <div className="alert alert-success mt-3">{success}</div>}
    </div>
  );
};

export default ImportExcel;