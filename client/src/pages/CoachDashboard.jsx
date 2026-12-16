import { useAuth } from '../context/AuthContext';
import ShortcutList from '../components/ShortcutList';

const coachShortcuts = [
  { to: "/register-athlete", title: "Register athlete", desc: "Submit a new athlete to your club for staff approval" },
  { to: "/request-tournament", title: "Request tournament entries", desc: "Pick club athletes to enter into a tournament" },
  { to: "/clubs", title: "View clubs", desc: "Browse all clubs and their athletes" },
];

function CoachDashboard() {
  const { user } = useAuth();

  return (
    <div className="container mt-4">
      <h2 className="mb-1">Coach Panel</h2>
      <p className="text-muted mb-4">
        Signed in as {user?.username}{user?.club_id ? '' : ' · no club assigned yet'}
      </p>

      {!user?.club_id && (
        <div className="alert alert-warning">
          You are not assigned to a club yet. Contact a staff member to get linked to your club.
        </div>
      )}

      <div className="row">
        <div className="col-lg-6">
          <ShortcutList items={coachShortcuts} />
        </div>
      </div>
    </div>
  );
}

export default CoachDashboard;
