import { BrowserRouter, Routes, Route } from "react-router-dom";
import "bootstrap/dist/css/bootstrap.min.css";
import { AuthProvider } from "./context/AuthContext";
import ProtectedRoute from "./components/ProtectedRoute";
import Navbar from "./components/Navbar";
import Home from "./pages/Home";
import Athletes from "./pages/Athletes";
import AthleteProfile from "./pages/AthleteProfile";
import Tournaments from "./pages/Tournaments";
import AdminDashboard from "./pages/AdminDashboard";
import AddAthlete from "./pages/AddAthlete";
import CreateTournament from "./pages/CreateTournament";
import ImportExcel from "./pages/ImportExcel";
import Rankings from "./pages/Rankings";
import Tournament from "./pages/Tournament"
import TournamentConfig from "./pages/TournamentConfig"
import CreateBracket from "./pages/CreateBracket"
import Login from "./pages/Login";
import AddWeightCategory from "./pages/AddWeightCategory"
import Clubs from "./pages/Clubs"
import ClubDetail from "./pages/ClubDetail"
import AddClub from "./pages/AddClub"
import RegisterAthlete from "./pages/RegisterAthlete"
import RequestTournamentRegistration from "./pages/RequestTournamentRegistration"
import CoachDashboard from "./pages/CoachDashboard"
import BulkAddToTournament from "./pages/BulkAddToTournament"
import ManageWeightCategories from "./pages/ManageWeightCategories"
import ManageAthletes from "./pages/ManageAthletes"
import Bracket from "./pages/Bracket"

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Navbar />
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/athletes" element={<Athletes />} />
          <Route path="/tournament/:id" element={<Tournament/>} />
          <Route path="/athletes/:id" element={<AthleteProfile />} />
          <Route path="/tournaments" element={<Tournaments />} />
          <Route path="/rankings" element={<Rankings />} />
          <Route path="/clubs" element={<Clubs />} />
          <Route path="/clubs/:id" element={<ClubDetail />} />
          {/* Brackets */}
          <Route path="/brackets/:tournamentId" element={<Bracket />} />
          <Route path="/brackets/:tournamentId/:groupKey" element={<Bracket />} />

          <Route path="/login" element={<Login />} />

          <Route path="/admin" element={<ProtectedRoute roles={["staff"]}><AdminDashboard /></ProtectedRoute>} />
          <Route path="/admin/add-athlete" element={<ProtectedRoute roles={["staff"]}><AddAthlete /></ProtectedRoute>} />
          <Route path="/admin/add-weightcategory" element={<ProtectedRoute roles={["staff"]}><AddWeightCategory></AddWeightCategory></ProtectedRoute>} />

          <Route path="/admin/create-tournament" element={<ProtectedRoute roles={["staff"]}><CreateTournament /></ProtectedRoute>} />
          <Route path="/admin/tournament/:id/create-bracket" element={<ProtectedRoute roles={["staff"]}><CreateBracket></CreateBracket></ProtectedRoute>} />
          <Route path="/admin/tournament/:id/config" element={<ProtectedRoute roles={["staff"]}><TournamentConfig/></ProtectedRoute>} />

          <Route path="/admin/import-excel" element={<ProtectedRoute roles={["staff"]}><ImportExcel /></ProtectedRoute>} />
          <Route path="/admin/add-club" element={<ProtectedRoute roles={["staff"]}><AddClub /></ProtectedRoute>} />
          <Route path="/register-athlete" element={<ProtectedRoute roles={["staff","coach"]}><RegisterAthlete /></ProtectedRoute>} />
          <Route path="/request-tournament" element={<ProtectedRoute roles={["staff","coach"]}><RequestTournamentRegistration /></ProtectedRoute>} />
          <Route path="/admin/bulk-add-tournament" element={<ProtectedRoute roles={["staff"]}><BulkAddToTournament /></ProtectedRoute>} />
          <Route path="/admin/weight-categories" element={<ProtectedRoute roles={["staff"]}><ManageWeightCategories /></ProtectedRoute>} />
          <Route path="/admin/manage-athletes" element={<ProtectedRoute roles={["staff"]}><ManageAthletes /></ProtectedRoute>} />
          <Route path="/coach" element={<ProtectedRoute roles={["staff","coach"]}><CoachDashboard /></ProtectedRoute>} />
          <Route path="*" element={<h2 className="text-center mt-5">Page not found</h2>} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;