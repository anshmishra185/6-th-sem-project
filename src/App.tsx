import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppLayout } from './components/layout/AppLayout';
import { ToastProvider } from './components/common/Toast';
import { useBackendHealth } from './hooks/useBackendHealth';
import { LandingPage } from './pages/LandingPage';
import { Dashboard } from './pages/Dashboard';
import { TrainPrediction } from './pages/TrainPrediction';
import { DelayForecast } from './pages/DelayForecast';
import { PropagationRisk } from './pages/PropagationRisk';
import { TrainExplorer } from './pages/TrainExplorer';
import { Analytics } from './pages/Analytics';
import { PredictionHistory } from './pages/PredictionHistory';
import { ModelPerformance } from './pages/ModelPerformance';
import { ModelMonitoring } from './pages/ModelMonitoring';
import { ExplainableAI } from './pages/ExplainableAI';
import { ReliabilityCentre } from './pages/ReliabilityCentre';
import { LiveRailwayCentre } from './pages/LiveRailwayCentre';
import { DelayPropagationCentre } from './pages/DelayPropagationCentre';
import { Reports } from './pages/Reports';
import { Settings } from './pages/Settings';
import { BrandIdentityStudio } from './pages/BrandIdentityStudio';

export const App: React.FC = () => {
  const { health, checking, refresh } = useBackendHealth();

  const withLayout = (element: React.ReactNode) => (
    <AppLayout health={health} checkingHealth={checking} onRefreshHealth={refresh}>
      {element}
    </AppLayout>
  );

  return (
    <ToastProvider>
      <BrowserRouter>
        <Routes>
          {/* Cinematic 3D RailAI Landing Page */}
          <Route path="/" element={<LandingPage />} />

          {/* 14-Module RailAI 2.0 Explainable Railway Intelligence Platform */}
          <Route path="/dashboard" element={withLayout(<Dashboard />)} />
          <Route path="/predict" element={withLayout(<TrainPrediction />)} />
          <Route path="/duration-forecast" element={withLayout(<DelayForecast />)} />
          <Route path="/explainability" element={withLayout(<ExplainableAI />)} />
          <Route path="/models" element={withLayout(<ModelPerformance />)} />
          <Route path="/reliability" element={withLayout(<ReliabilityCentre />)} />
          <Route path="/live" element={withLayout(<LiveRailwayCentre />)} />
          <Route path="/delay-propagation" element={withLayout(<DelayPropagationCentre />)} />
          <Route path="/propagation-risk" element={withLayout(<PropagationRisk />)} />
          <Route path="/trains" element={withLayout(<TrainExplorer />)} />
          <Route path="/analytics" element={withLayout(<Analytics />)} />
          <Route path="/history" element={withLayout(<PredictionHistory />)} />
          <Route path="/monitoring" element={withLayout(<ModelMonitoring />)} />
          <Route path="/reports" element={withLayout(<Reports />)} />
          <Route path="/brand-studio" element={withLayout(<BrandIdentityStudio />)} />
          <Route path="/settings" element={withLayout(<Settings />)} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </ToastProvider>
  );
};

export default App;
