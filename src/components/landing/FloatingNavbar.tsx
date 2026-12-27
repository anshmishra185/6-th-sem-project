import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Menu, X } from 'lucide-react';
import { RailAILogo } from '../logos';
import { cn } from '../../utils/format';

const LINKS = [
  { label: 'Home', href: '#home' },
  { label: '7 Innovations', href: '#features' },
  { label: 'Technology', href: '#technology' },
  { label: 'How It Works', href: '#how-it-works' },
  { label: 'Analytics', href: '#analytics' },
  { label: 'About', href: '#about' },
];

export const RailAiLogoIcon: React.FC<{ className?: string }> = ({ className }) => (
  <RailAILogo variant="icon" theme="dark" size={38} autoPlay={false} className={className} />
);

export const FloatingNavbar: React.FC = () => {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 36);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const handleNavClick = (href: string) => {
    setOpen(false);
    const target = document.querySelector(href);
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <header
      className={cn(
        'landing-nav fixed inset-x-0 top-0 z-50 transition-all duration-300',
        scrolled ? 'px-4 pt-3 sm:px-6' : 'px-4 pt-5 sm:px-8'
      )}
    >
      <div
        className={cn(
          'mx-auto flex max-w-7xl items-center justify-between rounded-2xl px-4 py-2.5 transition-all duration-300 sm:px-6',
          scrolled
            ? 'border border-white/15 bg-[#050B18]/80 shadow-[0_12px_40px_rgba(0,0,0,0.45)] backdrop-blur-xl'
            : 'border border-white/5 bg-[#050B18]/30 backdrop-blur-sm'
        )}
      >
        <a
          href="#home"
          onClick={(e) => {
            e.preventDefault();
            handleNavClick('#home');
          }}
          className="flex items-center"
        >
          <RailAILogo variant="compact" theme="dark" size={42} autoPlay />
        </a>

        <nav className="hidden items-center gap-7 lg:flex">
          {LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              onClick={(e) => {
                e.preventDefault();
                handleNavClick(link.href);
              }}
              className="group relative py-1 text-sm font-medium text-slate-300 transition hover:text-white"
            >
              {link.label}
              <span className="absolute bottom-0 left-0 h-[2px] w-0 bg-gradient-to-r from-[#00D4FF] to-[#1677D2] transition-all duration-300 group-hover:w-full" />
            </a>
          ))}
        </nav>

        <div className="hidden items-center gap-3 md:flex">
          <Link
            to="/settings"
            className="rounded-xl px-4 py-2 text-sm font-medium text-slate-300 transition hover:bg-white/5 hover:text-white"
          >
            Sign In
          </Link>
          <Link
            to="/dashboard"
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#1677D2] to-[#00D4FF] px-4 py-2 text-sm font-semibold text-[#050B18] shadow-[0_0_24px_rgba(0,212,255,0.35)] transition hover:brightness-110"
          >
            Launch Platform
            <ArrowUpRight className="h-4 w-4" />
          </Link>
        </div>

        <button
          type="button"
          onClick={() => setOpen((p) => !p)}
          className="rounded-xl border border-white/10 p-2 text-white md:hidden"
          aria-label="Toggle navigation menu"
        >
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* Mobile menu */}
      {open && (
        <div className="mx-auto mt-2 max-w-7xl rounded-2xl border border-white/15 bg-[#050B18]/95 p-4 backdrop-blur-xl md:hidden">
          <nav className="flex flex-col gap-1">
            {LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                onClick={(e) => {
                  e.preventDefault();
                  handleNavClick(link.href);
                }}
                className="rounded-xl px-3 py-2.5 text-sm font-medium text-slate-200 hover:bg-white/10"
              >
                {link.label}
              </a>
            ))}
          </nav>
          <div className="mt-3 flex flex-col gap-2 border-t border-white/10 pt-3">
            <Link
              to="/settings"
              onClick={() => setOpen(false)}
              className="rounded-xl border border-white/15 py-2.5 text-center text-sm font-medium text-white"
            >
              Sign In
            </Link>
            <Link
              to="/dashboard"
              onClick={() => setOpen(false)}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#1677D2] to-[#00D4FF] py-2.5 text-sm font-semibold text-[#050B18]"
            >
              Launch Platform
              <ArrowUpRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      )}
    </header>
  );
};
