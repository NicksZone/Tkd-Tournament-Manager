import axios from 'axios';

// Set REACT_APP_API_URL at build time for deployed builds (e.g. https://api.example.com/api).
// Falls back to the local dev server.
const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:5000/api';

const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true, // send HttpOnly cookie automatically
});

// Helper functions
export const getAthletes = (filters = {}) => {
  const params = new URLSearchParams(filters).toString();
  return api.get(`/athletes?${params}`);
};

// get data
export const getAthlete = (id) => api.get(`/athletes/${id}`);
export const getAllWeightCategories = () => api.get(`/weight-categories`);

// add data
export const addAthlete = (data) => api.post('/athletes', data);
export const addWeightCategory = (data) => api.post('/weight-categories', data);
export const updateWeightCategory = (id, data) => api.put(`/weight-categories/${id}`, data);
export const deleteWeightCategory = (id) => api.delete(`/weight-categories/${id}`);

// update data
export const updateAthlete = (id, data) => api.put(`/athletes/${id}`, data);

export const deleteAthlete = (id) => api.delete(`/athletes/${id}`);

// Tournament stuff
export const getTournament = (id) => api.get(`/tournaments/${id}`);
export const getTournaments = () => api.get('/tournaments');

// Brackets
export const getBrackets = (tournamentId) =>
  api.get(`/tournaments/${tournamentId}/brackets`);

export const createBracket = (tournamentId, data) =>
  api.post(`/tournaments/${tournamentId}/create-bracket`, data);

export const createTournament = (data) => api.post('/tournaments', data);

export const updateTournament = (id, data) => api.put(`/tournaments/${id}`, data);

export const addAthleteToTournament = (tournamentId, athleteIdOrBody, weightCategoryId = null) => {
  const isObj = typeof athleteIdOrBody === 'object' && athleteIdOrBody !== null;
  const athleteId = isObj ? athleteIdOrBody.athleteId : athleteIdOrBody;
  const wcId = isObj ? (athleteIdOrBody.weightCategoryId ?? null) : weightCategoryId;

  return api.post(`/tournaments/${tournamentId}/add-athlete`, { athleteId, weightCategoryId: wcId });
};

// Reclassify an entry that failed weigh-in (records the fee, resets weigh-in)
export const reclassifyParticipant = (tournamentId, entryId, weightCategoryId) =>
  api.post(`/tournaments/${tournamentId}/entries/${entryId}/reclassify`, { weight_category_id: weightCategoryId });

// Entries are per athlete + division; an athlete may hold several in one tournament.
export const removeEntry = (tournamentId, entryId) => api.delete(`/tournaments/${tournamentId}/entries/${entryId}`);

export const generateBrackets = (tournamentId) => api.post(`/tournaments/${tournamentId}/generate-brackets`, {});

// Rebuild a single bracket from its category's current passed athletes
export const exportBracketsExcelUrl = (tournamentId) =>
  `${API_BASE_URL}/tournaments/${tournamentId}/brackets/export`;

export const regenerateBracket = (tournamentId, groupKey) =>
  api.post(`/tournaments/${tournamentId}/regenerate-bracket`, { group_key: groupKey });

// Testing/setup shortcut: mark every pending weigh-in as passed
export const passAllWeightChecks = (tournamentId) =>
  api.put(`/tournaments/${tournamentId}/weight-check/pass-all`);

export const getTournamentMatches = (tournamentId) => api.get(`/tournaments/${tournamentId}/matches`);

export const setMatchWinner = (matchId, winnerId) => api.post(`/tournaments/matches/${matchId}/set-winner`, { winnerId });

export const updateMatch = (matchId, data) => api.put(`/tournaments/matches/${matchId}`, data);

export const deleteTournament = (tournamentId) => api.delete(`/tournaments/${tournamentId}`);

// Participants
export const getParticipants = (tournamentId, params) => api.get(`/tournaments/${tournamentId}/participants`, { params });
export const getTournamentResults = (tournamentId) => api.get(`/tournaments/${tournamentId}/results`);
export const finalizeBracket = (tournamentId, groupKey) => api.post(`/tournaments/${tournamentId}/finalize-bracket`, { group_key: groupKey });
export const archiveTournament = (tournamentId) => api.post(`/tournaments/${tournamentId}/archive`);
export const setWeightCheck = (tournamentId, entryId, status, actualWeight) =>
  api.put(`/tournaments/${tournamentId}/entries/${entryId}/weight-check`, { status, actual_weight: actualWeight });
export const setCompetingCategory = (tournamentId, entryId, weightCategoryId) =>
  api.put(`/tournaments/${tournamentId}/entries/${entryId}/competing-category`, { weight_category_id: weightCategoryId });

// Clubs
export const getClubs = () => api.get('/clubs');
export const getClub = (id) => api.get(`/clubs/${id}`);
export const createClub = (data) => api.post('/clubs', data);
export const updateClub = (id, data) => api.put(`/clubs/${id}`, data);
export const deleteClub = (id) => api.delete(`/clubs/${id}`);

// Coach management (staff only)
export const getFreeCoaches = () => api.get('/clubs/coaches/free');
export const assignCoach = (coachId, clubId) => api.post('/clubs/coaches/assign', { coach_id: coachId, club_id: clubId });
export const unassignCoach = (coachId) => api.post('/clubs/coaches/unassign', { coach_id: coachId });

// Age Groups
export const getAgeGroups = () => api.get('/age-groups');

// Athlete registrations (coach submits → staff approves)
export const submitRegistration = (data) => api.post('/athletes/registrations', data);
export const getPendingRegistrations = () => api.get('/athletes/registrations/pending');
export const approveRegistration = (id) => api.post(`/athletes/registrations/${id}/approve`);
export const rejectRegistration = (id, note) => api.post(`/athletes/registrations/${id}/reject`, { note });

// Tournament participation requests (coach submits → staff approves)
// athletes: [{ athlete_id, competing_weight_category_id }] — category null => athlete's home
export const submitParticipationRequests = (tournamentId, athletes) =>
  api.post('/tournaments/participation-requests', { tournament_id: tournamentId, athletes });
export const getPendingParticipationRequests = () => api.get('/tournaments/participation-requests/pending');
export const approveParticipationRequest = (id) => api.post(`/tournaments/participation-requests/${id}/approve`);
export const rejectParticipationRequest = (id, note) =>
  api.post(`/tournaments/participation-requests/${id}/reject`, { note });

// Unified notifications (staff)
export const getPendingNotifications = () => api.get('/notifications/pending');
export const getNotificationCounts = () => api.get('/notifications/counts');

// extra
export const importExcel = (file) => {
  const formData = new FormData();
  formData.append('file', file);
  return api.post('/athletes/import-excel', formData, {
    headers: { 'Content-Type': 'multipart/form-data' }
  });
};

export default api;
