import type React from 'react';
import { ExplainableAILogo } from './ExplainableAILogo';
import { MultiModelLogo } from './MultiModelLogo';
import { DelayForecastLogo } from './DelayForecastLogo';
import { PropagationNetworkLogo } from './PropagationNetworkLogo';
import { ReliabilityLogo } from './ReliabilityLogo';
import { HistoricalIntelligenceLogo } from './HistoricalIntelligenceLogo';
import { UnifiedPlatformLogo } from './UnifiedPlatformLogo';
import type { LogoControllerHandle, ModuleLogoProps } from './types';

export type ModuleLogoComponent = React.ForwardRefExoticComponent<
  ModuleLogoProps & React.RefAttributes<LogoControllerHandle>
>;

export interface ModuleLogoMeta {
  id: string;
  label: string;
  accent: string;
  Component: ModuleLogoComponent;
}

export const MODULE_LOGOS_BY_PATH: Record<string, ModuleLogoMeta> = {
  '/dashboard': {
    id: 'unified-platform',
    label: 'Unified Platform',
    accent: '#00D4FF',
    Component: UnifiedPlatformLogo,
  },
  '/explainability': {
    id: 'explainable-ai',
    label: 'Explainable AI',
    accent: '#00D4FF',
    Component: ExplainableAILogo,
  },
  '/models': {
    id: 'multi-model',
    label: 'Multi-Model Intelligence',
    accent: '#A78BFA',
    Component: MultiModelLogo,
  },
  '/predict': {
    id: 'delay-forecast',
    label: 'Delay Forecasting',
    accent: '#00D4FF',
    Component: DelayForecastLogo,
  },
  '/duration-forecast': {
    id: 'delay-forecast',
    label: 'Delay Duration Forecast',
    accent: '#00D4FF',
    Component: DelayForecastLogo,
  },
  '/propagation-risk': {
    id: 'propagation-network',
    label: 'Propagation Network',
    accent: '#FFB020',
    Component: PropagationNetworkLogo,
  },
  '/reliability': {
    id: 'reliability',
    label: 'Prediction Reliability',
    accent: '#22C55E',
    Component: ReliabilityLogo,
  },
  '/analytics': {
    id: 'historical-intelligence',
    label: 'Historical Intelligence',
    accent: '#00D4FF',
    Component: HistoricalIntelligenceLogo,
  },
};
