import { useParams } from "react-router-dom";
import { useEffect, useState } from "react";
import { getTournament } from "../services/api";
import BracketView from "../components/BracketView";

function Bracket() {
  const { tournamentId, groupKey } = useParams();
  const printingAll = !groupKey;
  const [tournament, setTournament] = useState(null);

  useEffect(() => {
    getTournament(tournamentId).then(r => setTournament(r.data)).catch(() => {});
  }, [tournamentId]);

  const heading = printingAll
    ? `All Brackets${tournament ? ` — ${tournament.name}` : ""}`
    : `Bracket: ${decodeURIComponent(groupKey)}`;

  return (
    <div className="container mt-4">
      <div className="d-flex justify-content-between align-items-center mb-3 no-print">
        <h3 className="mb-0">{heading}</h3>
        <button className="btn btn-outline-secondary btn-sm" onClick={() => window.print()}>
          {printingAll ? "Print All / Save PDF" : "Print / PDF"}
        </button>
      </div>

      {/* Title block — only rendered in the printed PDF */}
      <div className="print-title">
        {tournament?.name || "Tournament Brackets"}
        {tournament?.location ? ` · ${tournament.location}` : ""}
        {tournament?.date ? ` · ${new Date(tournament.date).toLocaleDateString()}` : ""}
      </div>

      <BracketView tournamentId={tournamentId} groupKey={groupKey ? decodeURIComponent(groupKey) : undefined} />
    </div>
  );
}

export default Bracket;
