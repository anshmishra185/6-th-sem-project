import {
  Activity,
  BarChart3,
  Clock,
  Cpu,
  FileBarChart2,
  GitBranch,
  HelpCircle,
  History,
  LayoutDashboard,
  Lightbulb,
  Palette,
  Radio,
  Search,
  Settings,
  ShieldCheck,
  TrainFront,
} from 'lucide-react';
import type React from 'react';

export interface NavItem {
  label: string;
  path: string;
  icon: React.ElementType;
  section: 'overview' | 'predictions' | 'intelligence' | 'system';
  badge?: string;
}

export const NAV_ITEMS: NavItem[] = [
  { label: 'Overview Dashboard', path: '/dashboard', icon: LayoutDashboard, section: 'overview' },
  {
    label: 'AI Delay Prediction',
    path: '/predict',
    icon: TrainFront,
    section: 'predictions',
    badge: '2-Stage',
  },
  {
    label: 'Delay Duration Forecast',
    path: '/duration-forecast',
    icon: Clock,
    section: 'predictions',
  },
  {
    label: 'Explainable AI Centre',
    path: '/explainability',
    icon: Lightbulb,
    section: 'predictions',
    badge: 'XAI',
  },
  {
    label: 'Multi-Model Intelligence',
    path: '/models',
    icon: Cpu,
    section: 'predictions',
  },
  {
    label: 'Prediction Reliability',
    path: '/reliability',
    icon: ShieldCheck,
    section: 'predictions',
    badge: 'CP',
  },
  {
    label: 'Propagation Network',
    path: '/propagation-risk',
    icon: GitBranch,
    section: 'predictions',
    badge: 'Beta',
  },
  {
    label: 'Live Railway Data',
    path: '/live',
    icon: Radio,
    section: 'intelligence',
    badge: 'Live',
  },
  {
    label: 'Delay Propagation',
    path: '/delay-propagation',
    icon: GitBranch,
    section: 'intelligence',
    badge: 'Ph6',
  },
  {
    label: 'Historical Intelligence',
    path: '/analytics',
    icon: BarChart3,
    section: 'intelligence',
  },
  { label: 'Train Explorer', path: '/trains', icon: Search, section: 'intelligence' },
  { label: 'Prediction History', path: '/history', icon: History, section: 'intelligence' },
  { label: 'Model Monitoring', path: '/monitoring', icon: Activity, section: 'intelligence' },
  { label: 'Reports & Insights', path: '/reports', icon: FileBarChart2, section: 'system' },
  {
    label: 'Brand Identity Studio',
    path: '/brand-studio',
    icon: Palette,
    section: 'system',
    badge: 'SVG',
  },
  { label: 'Settings', path: '/settings', icon: Settings, section: 'system' },
  { label: 'Help & Support', path: '/settings?tab=support', icon: HelpCircle, section: 'system' },
];

export const ROUTE_TITLES: Record<string, { title: string; breadcrumb: string }> = {
  '/dashboard': { title: 'Overview Command Dashboard', breadcrumb: 'Overview Dashboard' },
  '/predict': { title: 'Two-Stage AI Delay Prediction', breadcrumb: 'AI Delay Prediction' },
  '/duration-forecast': { title: 'Delay Duration Forecast', breadcrumb: 'Duration Forecast' },
  '/explainability': { title: 'Explainable AI Centre (SHAP)', breadcrumb: 'Explainable AI' },
  '/models': { title: 'Multi-Model Intelligence Centre', breadcrumb: 'Multi-Model Centre' },
  '/reliability': {
    title: 'Prediction Reliability & Uncertainty',
    breadcrumb: 'Reliability Centre',
  },
  '/live': {
    title: 'Live Railway & Weather Data Centre',
    breadcrumb: 'Live Railway Data',
  },
  '/delay-propagation': {
    title: 'Train Delay Propagation Intelligence Centre',
    breadcrumb: 'Delay Propagation',
  },
  '/propagation-risk': {
    title: 'Delay Propagation Network',
    breadcrumb: 'Propagation Network',
  },
  '/analytics': {
    title: 'Historical Railway Intelligence',
    breadcrumb: 'Historical Intelligence',
  },
  '/trains': { title: 'Train Explorer', breadcrumb: 'Train Explorer' },
  '/history': { title: 'Prediction History', breadcrumb: 'Prediction History' },
  '/monitoring': { title: 'Model Monitoring & Drift', breadcrumb: 'Model Monitoring' },
  '/reports': { title: 'Reports & Insights', breadcrumb: 'Reports' },
  '/brand-studio': { title: 'Brand Identity Studio', breadcrumb: 'Brand Studio' },
  '/settings': { title: 'Settings & Configuration', breadcrumb: 'Settings' },
};

export const SIDEBAR_SECTIONS = [
  { id: 'overview', label: 'Command' },
  { id: 'predictions', label: 'Seven AI Innovations' },
  { id: 'intelligence', label: 'Intelligence & MLOps' },
  { id: 'system', label: 'Workspace' },
] as const;

export const SYSTEM_HEALTH_ICON = Activity;
