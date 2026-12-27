export type LogoTheme = 'dark' | 'light';

export type MainLogoVariant = 'horizontal' | 'icon' | 'compact' | 'monochrome';

export type LogoPlaybackState = 'idle' | 'playing' | 'paused' | 'completed' | 'static';

export interface LogoControllerHandle {
  play: () => void;
  pause: () => void;
  replay: () => void;
  showStatic: () => void;
  state: LogoPlaybackState;
}

export interface ModuleLogoProps {
  size?: number;
  theme?: LogoTheme;
  autoPlay?: boolean;
  isStatic?: boolean;
  interactive?: boolean;
  className?: string;
  title?: string;
  onStateChange?: (state: LogoPlaybackState) => void;
}

export interface LogoPaletteTokens {
  primary: string;
  secondary: string;
  accent: string;
  surface: string;
  muted: string;
  text: string;
}

export function getLogoTokens(theme: LogoTheme): LogoPaletteTokens {
  if (theme === 'light') {
    return {
      primary: '#071B35',
      secondary: '#145DA0',
      accent: '#0284C7',
      surface: '#F1F5F9',
      muted: '#64748B',
      text: '#071B35',
    };
  }
  return {
    primary: '#FFFFFF',
    secondary: '#145DA0',
    accent: '#00D4FF',
    surface: '#071B35',
    muted: '#B8C5D6',
    text: '#FFFFFF',
  };
}
