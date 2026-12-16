import { useState, useEffect } from 'react';
import { getAllWeightCategories, updateWeightCategory, deleteWeightCategory, getAgeGroups, addWeightCategory } from '../services/api';

function ManageWeightCategories() {
  const [categories, setCategories] = useState([]);
  const [ageGroups, setAgeGroups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState(null);
  const [editForm, setEditForm] = useState({ name: '', gender: '', weight: '', age_group_id: '' });
  const [adding, setAdding] = useState(false);
  const [newForm, setNewForm] = useState({ name: '', gender: '', weight: '', age_group_id: '' });

  const fetchData = () => {
    Promise.all([
      getAllWeightCategories().then(r => setCategories(r.data)),
      getAgeGroups().then(r => setAgeGroups(r.data)),
    ]).catch(console.error).finally(() => setLoading(false));
  };

  useEffect(() => { fetchData(); }, []);

  const startEdit = (cat) => {
    setEditingId(cat.id);
    setEditForm({ name: cat.name, gender: cat.gender, weight: cat.weight, age_group_id: cat.age_group_id || '' });
  };

  const handleEditChange = (e) => {
    setEditForm({ ...editForm, [e.target.name]: e.target.value });
  };

  const saveEdit = async () => {
    try {
      await updateWeightCategory(editingId, { ...editForm, weight: parseFloat(editForm.weight), age_group_id: editForm.age_group_id ? Number(editForm.age_group_id) : null });
      setEditingId(null);
      fetchData();
    } catch { alert('Failed to update'); }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this weight category?')) return;
    try { await deleteWeightCategory(id); fetchData(); }
    catch { alert('Failed to delete'); }
  };

  const handleAdd = async () => {
    try {
      await addWeightCategory({ ...newForm, weight: parseFloat(newForm.weight), age_group_id: newForm.age_group_id ? Number(newForm.age_group_id) : null });
      setAdding(false);
      setNewForm({ name: '', gender: '', weight: '', age_group_id: '' });
      fetchData();
    } catch { alert('Failed to add'); }
  };

  if (loading) return <div className="container mt-4"><div className="spinner-border" /></div>;

  return (
    <div className="container mt-4">
      <div className="d-flex justify-content-between align-items-center mb-3">
        <h3 className="mb-0">Weight Categories</h3>
        <button className="btn btn-primary btn-sm" onClick={() => setAdding(true)}>+ Add New</button>
      </div>

      {adding && (
        <div className="card mb-3 border-primary">
          <div className="card-body">
            <div className="row g-2">
              <div className="col-md-2">
                <select className="form-select form-select-sm" value={newForm.age_group_id} onChange={e => setNewForm({...newForm, age_group_id: e.target.value})}>
                  <option value="">Age Group</option>
                  {ageGroups.map(ag => <option key={ag.id} value={ag.id}>{ag.name}</option>)}
                </select>
              </div>
              <div className="col-md-2">
                <select className="form-select form-select-sm" value={newForm.gender} onChange={e => setNewForm({...newForm, gender: e.target.value})}>
                  <option value="">Gender</option>
                  <option value="male">Male</option>
                  <option value="female">Female</option>
                </select>
              </div>
              <div className="col-md-2"><input className="form-control form-control-sm" placeholder="Name" value={newForm.name} onChange={e => setNewForm({...newForm, name: e.target.value})} /></div>
              <div className="col-md-2"><input className="form-control form-control-sm" type="number" placeholder="kg" value={newForm.weight} onChange={e => setNewForm({...newForm, weight: e.target.value})} /></div>
              <div className="col-md-2">
                <button className="btn btn-success btn-sm me-1" onClick={handleAdd}>Save</button>
                <button className="btn btn-outline-secondary btn-sm" onClick={() => setAdding(false)}>Cancel</button>
              </div>
            </div>
          </div>
        </div>
      )}

      <table className="table table-hover align-middle">
        <thead className="table-light">
          <tr><th>Age Group</th><th>Gender</th><th>Name</th><th>Weight</th><th className="text-end">Actions</th></tr>
        </thead>
        <tbody>
          {categories.map(cat => (
            <tr key={cat.id}>
              {editingId === cat.id ? (
                <>
                  <td>
                    <select className="form-select form-select-sm" name="age_group_id" value={editForm.age_group_id} onChange={handleEditChange}>
                      <option value="">—</option>
                      {ageGroups.map(ag => <option key={ag.id} value={ag.id}>{ag.name}</option>)}
                    </select>
                  </td>
                  <td>
                    <select className="form-select form-select-sm" name="gender" value={editForm.gender} onChange={handleEditChange}>
                      <option value="male">Male</option>
                      <option value="female">Female</option>
                    </select>
                  </td>
                  <td><input className="form-control form-control-sm" name="name" value={editForm.name} onChange={handleEditChange} /></td>
                  <td><input className="form-control form-control-sm" type="number" name="weight" value={editForm.weight} onChange={handleEditChange} /></td>
                  <td className="text-end">
                    <button className="btn btn-success btn-sm me-1" onClick={saveEdit}>Save</button>
                    <button className="btn btn-outline-secondary btn-sm" onClick={() => setEditingId(null)}>Cancel</button>
                  </td>
                </>
              ) : (
                <>
                  <td>{cat.age_groups?.name || '—'}</td>
                  <td>{cat.gender}</td>
                  <td>{cat.name}</td>
                  <td>{cat.weight} kg</td>
                  <td className="text-end">
                    <button className="btn btn-outline-primary btn-sm me-1" onClick={() => startEdit(cat)}>Edit</button>
                    <button className="btn btn-outline-danger btn-sm" onClick={() => handleDelete(cat.id)}>✕</button>
                  </td>
                </>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default ManageWeightCategories;
