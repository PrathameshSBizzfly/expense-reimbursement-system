import { Navigate, Route, Routes } from 'react-router-dom';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import { LoadingState } from './components/ui.jsx';
import { useAuth } from './context/AuthContext.jsx';
import AppLayout from './layouts/AppLayout.jsx';
import AcceptInvitationPage from './pages/AcceptInvitationPage.jsx';
import LoginPage from './pages/LoginPage.jsx';
import NotFoundPage from './pages/NotFoundPage.jsx';
import ClaimDetailsPage from './pages/shared/ClaimDetailsPage.jsx';
import NotificationsPage from './pages/shared/NotificationsPage.jsx';
import InvitationsPage from './pages/admin/InvitationsPage.jsx';
import AdminDashboard from './pages/admin/AdminDashboard.jsx';
import AdminClaims from './pages/admin/AdminClaims.jsx';
import UserManagement from './pages/admin/UserManagement.jsx';
import UserFormPage from './pages/admin/UserFormPage.jsx';
import EmployeeDashboard from './pages/employee/EmployeeDashboard.jsx';
import ClaimFormPage from './pages/employee/ClaimFormPage.jsx';
import MyClaims from './pages/employee/MyClaims.jsx';
import ManagerDashboard from './pages/manager/ManagerDashboard.jsx';
import PendingQueue from './pages/manager/PendingQueue.jsx';
import ReviewClaimPage from './pages/manager/ReviewClaimPage.jsx';
import ReviewHistory from './pages/manager/ReviewHistory.jsx';
import TeamPage from './pages/manager/TeamPage.jsx';
import { homePathForRole } from './utils/format.js';

function HomeRedirect() {
  const { user, initializing } = useAuth();
  if (initializing) return <LoadingState />;
  return <Navigate to={user ? homePathForRole(user.role) : '/login'} replace />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      {/* Public: opened from the invitation email */}
      <Route path="/accept-invitation" element={<AcceptInvitationPage />} />
      <Route path="/" element={<HomeRedirect />} />

      <Route element={<ProtectedRoute roles={['ADMIN']} />}>
        <Route path="/admin" element={<AppLayout />}>
          <Route index element={<AdminDashboard />} />
          <Route path="users" element={<UserManagement />} />
          <Route path="users/new" element={<UserFormPage />} />
          <Route path="users/:id/edit" element={<UserFormPage />} />
          <Route path="claims" element={<AdminClaims />} />
          <Route path="claims/:id" element={<ClaimDetailsPage backTo="/admin/claims" />} />
          <Route path="invitations" element={<InvitationsPage />} />
          <Route path="notifications" element={<NotificationsPage />} />
        </Route>
      </Route>

      <Route element={<ProtectedRoute roles={['EMPLOYEE']} />}>
        <Route path="/employee" element={<AppLayout />}>
          <Route index element={<EmployeeDashboard />} />
          <Route path="claims" element={<MyClaims />} />
          <Route path="claims/new" element={<ClaimFormPage />} />
          <Route path="claims/:id" element={<ClaimDetailsPage backTo="/employee/claims" canEdit />} />
          <Route path="claims/:id/edit" element={<ClaimFormPage />} />
          <Route path="notifications" element={<NotificationsPage />} />
        </Route>
      </Route>

      <Route element={<ProtectedRoute roles={['MANAGER']} />}>
        <Route path="/manager" element={<AppLayout />}>
          <Route index element={<ManagerDashboard />} />
          <Route path="queue" element={<PendingQueue />} />
          <Route path="claims/:id" element={<ReviewClaimPage />} />
          <Route path="history" element={<ReviewHistory />} />
          <Route path="team" element={<TeamPage />} />
          <Route path="notifications" element={<NotificationsPage />} />
        </Route>
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
