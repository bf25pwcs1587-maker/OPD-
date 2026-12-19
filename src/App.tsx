import { useState } from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthScreen } from './components/AuthScreen';
import { PublicBookingScreen } from './components/PublicBookingScreen';
import { Layout } from './components/Layout';
import { DashboardView } from './components/views/DashboardView';
import { QueueView } from './components/views/QueueView';
import { PatientsView } from './components/views/PatientsView';
import { AppointmentsView } from './components/views/AppointmentsView';
import { ConsultationsView } from './components/views/ConsultationsView';
import { BillingView } from './components/views/BillingView';
import { PharmacyLabView } from './components/views/PharmacyLabView';
import { DoctorsView } from './components/views/DoctorsView';
import { SecurityAuditView } from './components/views/SecurityAuditView';
import { ProjectTeamView } from './components/views/ProjectTeamView';
import { OpdProvider, useOpd } from './store/opdStore';
import { canAccessSection } from './utils/security';

function AppShell() {
  const { ready, session, activeSection } = useOpd();
  const [showPublicBooking, setShowPublicBooking] = useState<boolean>(() => {
    try {
      return new URLSearchParams(window.location.search).get('book') === '1';
    } catch {
      return false;
    }
  });

  if (!ready) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F5F7F8] dark:bg-[#0B1215]">
        <p className="text-sm font-medium text-slate-500 dark:text-slate-400">
          Initializing PulseCare OPD...
        </p>
      </div>
    );
  }

  if (!session) {
    if (showPublicBooking) {
      return (
        <PublicBookingScreen
          onBackToLogin={() => {
            setShowPublicBooking(false);
            try {
              const url = new URL(window.location.href);
              url.searchParams.delete('book');
              window.history.replaceState({}, '', url.toString());
            } catch {
              // ignore
            }
          }}
        />
      );
    }
    return (
      <AuthScreen
        onOpenPublicBooking={() => {
          setShowPublicBooking(true);
          try {
            const url = new URL(window.location.href);
            url.searchParams.set('book', '1');
            window.history.replaceState({}, '', url.toString());
          } catch {
            // ignore
          }
        }}
      />
    );
  }

  const effectiveSection = canAccessSection(session.role, activeSection) ? activeSection : 'dashboard';

  return (
    <Layout>
      {effectiveSection === 'dashboard' && <DashboardView />}
      {effectiveSection === 'queue' && <QueueView />}
      {effectiveSection === 'patients' && <PatientsView />}
      {effectiveSection === 'appointments' && <AppointmentsView />}
      {effectiveSection === 'consultations' && <ConsultationsView />}
      {effectiveSection === 'billing' && <BillingView />}
      {effectiveSection === 'pharmacy' && <PharmacyLabView />}
      {effectiveSection === 'doctors' && <DoctorsView />}
      {effectiveSection === 'security' && <SecurityAuditView />}
      {effectiveSection === 'project' && <ProjectTeamView />}
    </Layout>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <OpdProvider>
        <AppShell />
      </OpdProvider>
    </ErrorBoundary>
  );
}
