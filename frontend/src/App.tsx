import { Navigate, Route, Routes } from "react-router-dom";
import ProtectedRoute from "@/components/ProtectedRoute";
import AppLayout from "@/layouts/AppLayout";
import { useAuth } from "@/context/AuthContext";
import Landing from "@/pages/Landing";
import Login from "@/pages/Login";
import Register from "@/pages/Register";
import Dashboard from "@/pages/Dashboard";
import TextEncryption from "@/pages/TextEncryption";
import Steganography from "@/pages/Steganography";
import ImageEncryption from "@/pages/ImageEncryption";
import SecureSharing from "@/pages/SecureSharing";
import SharedAccess from "@/pages/SharedAccess";
import SecurityAnalyzer from "@/pages/SecurityAnalyzer";
import ActivityHistory from "@/pages/ActivityHistory";
import Settings from "@/pages/Settings";
import NotFound from "@/pages/NotFound";

/** Signed-in users who open /login or /register are sent straight to the dashboard. */
function GuestOnly({ children }: { children: JSX.Element }) {
  const { user, loading } = useAuth();
  if (loading) return null;
  return user ? <Navigate to="/dashboard" replace /> : children;
}

export default function App() {
  return (
    <Routes>
      {/* Public */}
      <Route path="/" element={<Landing />} />
      <Route path="/login" element={<GuestOnly><Login /></GuestOnly>} />
      <Route path="/register" element={<GuestOnly><Register /></GuestOnly>} />
      <Route path="/share/:token" element={<SharedAccess />} />

      {/* Authenticated */}
      <Route element={<ProtectedRoute />}>
        <Route element={<AppLayout />}>
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/text-encryption" element={<TextEncryption />} />
          <Route path="/steganography" element={<Steganography />} />
          <Route path="/image-encryption" element={<ImageEncryption />} />
          <Route path="/sharing" element={<SecureSharing />} />
          <Route path="/analyzer" element={<SecurityAnalyzer />} />
          <Route path="/history" element={<ActivityHistory />} />
          <Route path="/settings" element={<Settings />} />
        </Route>
      </Route>

      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
