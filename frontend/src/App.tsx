import React from "react";
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation } from "react-router-dom";

import { Navbar } from "@/components/layout/Navbar";
import { Landing } from "@/pages/Landing";
import { Login } from "@/pages/auth/Login";
import { Signup } from "@/pages/auth/Signup";
import { useAuth } from "@/hooks/useAuth";

// Lazy load pages for better performance
const PatientDashboard = React.lazy(() =>
  import("@/pages/patient/Dashboard").then((module) => ({ default: module.default }))
);
const Records = React.lazy(() => import("@/pages/patient/Records"));
const PatientConsent = React.lazy(() => import("./pages/patient/Consent"));
const Analysis = React.lazy(() =>
  import("@/pages/patient/Analysis").then((module) => ({ default: module.Analysis }))
);
const PharmacyChat = React.lazy(() =>
  import("@/pages/patient/PharmacyChat").then((module) => ({ default: module.PharmacyChat }))
);
const MyMedicines = React.lazy(() => import("@/pages/patient/MyMedicines"));
const HealthTracker = React.lazy(() => import("@/pages/patient/HealthTracker"));
const RehabHub = React.lazy(() => import("@/pages/patient/RehabHub"));
const PracticeSession = React.lazy(() => import("@/pages/patient/PracticeSession"));


const Chat = React.lazy(() =>
  import("@/pages/patient/Chat").then((module) => ({ default: module.Chat }))
);
const DoctorDashboard = React.lazy(() => import("@/pages/doctor/Dashboard"));
const Scan = React.lazy(() =>
  import("@/pages/doctor/Scan").then((module) => ({ default: module.Scan }))
);
const PatientView = React.lazy(() =>
  import("@/pages/doctor/PatientView").then((module) => ({ default: module.PatientView }))
);

const PharmacistDashboard = React.lazy(() => import("@/pages/pharmacist/Dashboard"));

const HospitalDashboard = React.lazy(() => import("@/pages/hospital/Dashboard"));

const ResetPassword = React.lazy(() =>
  import("@/pages/auth/ResetPassword").then((module) => ({ default: module.ResetPassword }))
);
const UpdatePassword = React.lazy(() =>
  import("@/pages/auth/UpdatePassword").then((module) => ({ default: module.UpdatePassword }))
);

const PaymentSuccess = React.lazy(() => import("@/pages/PaymentSuccess"));
const PaymentCancel = React.lazy(() => import("@/pages/PaymentCancel"));
const MarketplacePage = React.lazy(() => import("@/components/marketplace/Marketplace"));

function LoadingSpinner() {
  return (
    <div className="flex items-center justify-center min-h-screen">
      <div className="animate-spin w-8 h-8 border-4 border-primary border-t-transparent rounded-full" />
    </div>
  );
}

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();

  if (loading) return <LoadingSpinner />;
  if (!user) return <Navigate to="/login" replace />;

  return <React.Suspense fallback={<LoadingSpinner />}>{children}</React.Suspense>;
}

// Checks both authentication AND role. Redirects unauthorized users to /dashboard
// so DashboardRouter can send them to their correct home page.
function RoleRoute({
  allowedRole,
  children,
}: {
  allowedRole: "patient" | "doctor" | "pharmacist" | "hospital" | Array<"patient" | "doctor" | "pharmacist" | "hospital">;
  children: React.ReactNode;
}) {
  const { user, role, loading } = useAuth();

  if (loading) return <LoadingSpinner />;
  if (!user) return <Navigate to="/login" replace />;

  const isAllowed = Array.isArray(allowedRole)
    ? allowedRole.includes(role as any)
    : role === allowedRole;

  if (!isAllowed) return <Navigate to="/dashboard" replace />;

  return <React.Suspense fallback={<LoadingSpinner />}>{children}</React.Suspense>;
}

function PublicRoute({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();

  if (loading) return <LoadingSpinner />;
  if (user) return <Navigate to="/dashboard" replace />;

  return <React.Suspense fallback={<LoadingSpinner />}>{children}</React.Suspense>;
}

function DashboardRouter() {
  const { role, loading } = useAuth();

  if (loading) return <LoadingSpinner />;

  // Temporary dev log to see exactly what role is evaluated:
  console.log("DashboardRouter Role:", role);

  if (role === "doctor") return <DoctorDashboard />;
  if (role === "pharmacist") return <Navigate to="/pharmacist/dashboard" replace />;
  if (role === "hospital") return <Navigate to="/hospital/triage" replace />;

  if (role !== "patient" && role !== "doctor" && role !== "pharmacist" && role !== "hospital") {
    // If we reach here, role is something unexpected (maybe null or undefined)
    return (
      <div className="p-10">
        <h1 className="text-xl font-bold text-red-500">Routing Debug</h1>
        <p>Your resolved role is: <code>{JSON.stringify(role)}</code></p>
        <p>If you signed up as a pharmacist, something failed to save the role to your profile.</p>
        <button className="mt-4 px-4 py-2 bg-primary text-white" onClick={() => window.location.href = '/'}>Go Home</button>
      </div>
    );
  }

  // Default fallback if profile is loaded but no other role matched (implies patient)
  return <PatientDashboard />;
}

import { AlertProvider } from "@/providers/AlertProvider";
import { SidebarProvider } from "@/components/ui/sidebar";
import { GlobalAlertContainer } from "@/components/layout/GlobalAlertContainer";
import { MedicineReminder } from "@/components/features/MedicineReminder";

function MainLayout() {
  const location = useLocation();
  const isLanding = location.pathname === '/';

  return (
    <SidebarProvider>
      {!isLanding && <Navbar />}
      <div className="flex flex-col flex-1 min-w-0 w-full min-h-screen text-foreground">
        <GlobalAlertContainer />
        <MedicineReminder />
        <main className="flex-1 w-full relative">
        <Routes>
          {/* Public routes */}
          <Route
            path="/"
            element={
              <PublicRoute>
                <Landing />
              </PublicRoute>
            }
          />
          <Route
            path="/login"
            element={
              <PublicRoute>
                <Login />
              </PublicRoute>
            }
          />
          <Route
            path="/signup"
            element={
              <PublicRoute>
                <Signup />
              </PublicRoute>
            }
          />
          <Route
            path="/reset-password"
            element={
              <PublicRoute>
                <ResetPassword />
              </PublicRoute>
            }
          />
          <Route
            path="/update-password"
            element={
              <UpdatePassword />
            }
          />

          {/* Protected routes */}
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute>
                <DashboardRouter />
              </ProtectedRoute>
            }
          />

          {/* Patient */}
          <Route
            path="/patient/records"
            element={
              <RoleRoute allowedRole="patient">
                <Records />
              </RoleRoute>
            }
          />
          <Route
            path="/patient/routines"
            element={
              <RoleRoute allowedRole="patient">
                <HealthTracker />
              </RoleRoute>
            }
          />
          {/* Isolated Home Recovery & Camera CV Module */}
          <Route
            path="/rehab"
            element={
              <RoleRoute allowedRole={["patient", "doctor"]}>
                <RehabHub />
              </RoleRoute>
            }
          />
          <Route
            path="/rehab/practice"
            element={
              <RoleRoute allowedRole="patient">
                <PracticeSession />
              </RoleRoute>
            }
          />
          {/* Payment Callbacks */}
          <Route
            path="/payment/success"
            element={
              <RoleRoute allowedRole="patient">
                <PaymentSuccess />
              </RoleRoute>
            }
          />
          <Route
            path="/payment/cancel"
            element={
              <RoleRoute allowedRole="patient">
                <PaymentCancel />
              </RoleRoute>
            }
          />
          <Route
            path="/patient/consent"
            element={
              <RoleRoute allowedRole="patient">
                <PatientConsent />
              </RoleRoute>
            }
          />
          <Route
            path="/patient/chat"
            element={
              <RoleRoute allowedRole="patient">
                <Chat />
              </RoleRoute>
            }
          />
          <Route
            path="/patient/analysis"
            element={
              <RoleRoute allowedRole={["patient", "doctor", "hospital"]}>
                <Analysis />
              </RoleRoute>
            }
          />
          <Route
            path="/patient/analysis/:patientId"
            element={
              <RoleRoute allowedRole={["patient", "doctor", "hospital"]}>
                <Analysis />
              </RoleRoute>
            }
          />
          <Route
            path="/patient/pharmacy-chat"
            element={
              <RoleRoute allowedRole="patient">
                <PharmacyChat />
              </RoleRoute>
            }
          />
          <Route
            path="/patient/my-medicines"
            element={
              <RoleRoute allowedRole="patient">
                <MyMedicines />
              </RoleRoute>
            }
          />

          {/* Doctor */}
          <Route
            path="/doctor"
            element={
              <RoleRoute allowedRole="doctor">
                <DoctorDashboard />
              </RoleRoute>
            }
          />
          <Route
            path="/doctor/scan"
            element={
              <RoleRoute allowedRole="doctor">
                <Scan />
              </RoleRoute>
            }
          />
          <Route
            path="/doctor/patient/:patientId"
            element={
              <RoleRoute allowedRole="doctor">
                <PatientView />
              </RoleRoute>
            }
          />

          {/* Pharmacist */}
          <Route
            path="/pharmacist/dashboard"
            element={
              <RoleRoute allowedRole="pharmacist">
                <PharmacistDashboard />
              </RoleRoute>
            }
          />

          {/* Hospital */}
          <Route
            path="/hospital"
            element={
              <RoleRoute allowedRole="hospital">
                <HospitalDashboard defaultTab="queue" />
              </RoleRoute>
            }
          />
          <Route
            path="/hospital/dashboard"
            element={
              <RoleRoute allowedRole="hospital">
                <HospitalDashboard defaultTab="queue" />
              </RoleRoute>
            }
          />
          <Route
            path="/hospital/triage"
            element={
              <RoleRoute allowedRole="hospital">
                <HospitalDashboard defaultTab="queue" />
              </RoleRoute>
            }
          />
          <Route
            path="/hospital/load-balancer"
            element={
              <RoleRoute allowedRole="hospital">
                <HospitalDashboard defaultTab="resources" />
              </RoleRoute>
            }
          />
          <Route
            path="/hospital/federation"
            element={
              <RoleRoute allowedRole={["hospital", "doctor"]}>
                <HospitalDashboard defaultTab="federation" />
              </RoleRoute>
            }
          />
          <Route
            path="/marketplace"
            element={
              <RoleRoute allowedRole={["patient", "doctor", "hospital", "pharmacist"]}>
                <div className="max-w-7xl mx-auto px-4 py-8">
                  <MarketplacePage />
                </div>
              </RoleRoute>
            }
          />

          {/* 404 */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      </div>
    </SidebarProvider>
  );
}

function App() {
  return (
    <Router>
      <AlertProvider>
        <MainLayout />
      </AlertProvider>
    </Router>
  );
}

export default App;