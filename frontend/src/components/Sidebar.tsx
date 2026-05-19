import { type ReactNode } from 'react';
import {
  LayoutDashboard,
  BarChart3,
  Briefcase,
  Trophy,
  Brain,
  Bitcoin,
  Bot,
  Settings,
  Menu,
  X,
  ChevronLeft,
  ChevronRight,
  GraduationCap,
  Newspaper,
  Tags,
  Landmark,
  LogOut,
  User,
  ClipboardCheck,
  Moon,
  Sun
} from 'lucide-react';
import { Logo } from './Logo';
import type { DashboardData } from '../types';

export type NavPage = 'dashboard' | 'crypto' | 'viop' | 'warrants' | 'commodities' | 'market' | 'news' | 'symbols' | 'portfolio' | 'leaderboard' | 'coach' | 'aiInvestor' | 'academy' | 'suitability';

type SidebarProps = {
  activePage: NavPage;
  onNavigate: (page: NavPage) => void;
  mobileOpen: boolean;
  onMobileToggle: () => void;
  desktopOpen: boolean;
  onDesktopToggle: () => void;
  user?: { id: string; email: string; display_name: string } | null;
  data?: DashboardData;
  onLogout?: () => Promise<void>;
  theme?: 'light' | 'dark';
  onThemeToggle?: () => void;
};

type NavItem = {
  id: NavPage;
  label: string;
  icon: ReactNode;
};

const navItems: NavItem[] = [
  { id: 'dashboard', label: 'Genel Bakış', icon: <LayoutDashboard className="h-[18px] w-[18px]" /> },
  { id: 'news', label: 'Haberler', icon: <Newspaper className="h-[18px] w-[18px]" /> },
  { id: 'symbols', label: 'Piyasalar', icon: <BarChart3 className="h-[18px] w-[18px]" /> },
  { id: 'portfolio', label: 'Portföy', icon: <Briefcase className="h-[18px] w-[18px]" /> },
  { id: 'leaderboard', label: 'Liderlik', icon: <Trophy className="h-[18px] w-[18px]" /> },
  { id: 'academy', label: 'Akademi', icon: <GraduationCap className="h-[18px] w-[18px]" /> },
  { id: 'suitability', label: 'Uygunluk Testi', icon: <ClipboardCheck className="h-[18px] w-[18px]" /> },
  { id: 'coach', label: 'AI Koç', icon: <Brain className="h-[18px] w-[18px]" /> },
  { id: 'aiInvestor', label: 'AI Yatırımcı', icon: <Bot className="h-[18px] w-[18px]" /> },
];

export function Sidebar({ activePage, onNavigate, mobileOpen, onMobileToggle, desktopOpen, onDesktopToggle, user, data, onLogout, theme = 'light', onThemeToggle }: SidebarProps) {
  const handleLogout = async () => {
    if (onLogout) {
      await onLogout();
    }
  };

  return (
    <>
      {/* Desktop sidebar toggle - slim vertical pill on the left edge */}
      <div className={`fixed top-1/2 z-50 hidden -translate-y-1/2 transition-[left] duration-300 ease-out lg:flex ${desktopOpen ? 'left-[238px]' : 'left-0'}`}>
        <button
          onClick={onDesktopToggle}
          aria-label={desktopOpen ? 'Menüyü gizle' : 'Menüyü göster'}
          className={`sidebar-desktop-toggle ${desktopOpen ? 'is-open' : 'is-closed'}`}
        >
          <span className="sidebar-toggle-glow" />
          <span className="sidebar-toggle-icon">
            {desktopOpen ? <ChevronLeft className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
          </span>
        </button>
      </div>

      {/* Mobile hamburger button */}
      <button
        onClick={onMobileToggle}
        className={`sidebar-mobile-toggle ${mobileOpen ? 'is-open' : ''}`}
        aria-label="Menü"
      >
        <span className="sidebar-toggle-glow" />
        <span className="sidebar-toggle-icon">
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </span>
      </button>

      {/* Mobile overlay */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/30 lg:hidden backdrop-blur-sm"
          onClick={onMobileToggle}
        />
      )}

      {/* Sidebar */}
      <aside
        style={{ backgroundColor: '#1e293b' }}
        className={`fixed top-0 left-0 z-40 h-full w-[260px] shadow-sidebar flex flex-col transition-transform duration-300 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        } ${desktopOpen ? 'lg:translate-x-0' : 'lg:-translate-x-full'}`}
      >
        {/* Logo */}
        <div className="px-6 pt-7 pb-6 border-b border-white/10">
          <Logo />
        </div>

        {/* User Profile */}
        {data?.displayName && (
          <div className="px-4 py-4 border-b border-white/10">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-full bg-gradient-to-br from-blue-500 to-emerald-500 flex items-center justify-center shadow-lg shadow-blue-500/20">
                <User className="h-5 w-5 text-white" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-white truncate">{data.displayName}</p>
                <p className="text-xs text-slate-400 truncate">{user?.email || 'Misafir'}</p>
              </div>
            </div>
          </div>
        )}

        {/* Navigation */}
        <nav className="flex-1 px-4 py-5 space-y-1 overflow-y-auto">
          {navItems.map((item) => (
            <button
              key={item.id}
              onClick={() => {
                onNavigate(item.id);
              }}
              className={`sidebar-link ${activePage === item.id ? 'active' : ''}`}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          ))}
        </nav>

        {/* Bottom section */}
        <div className="px-4 pb-6 space-y-2">
          <div className="border-t border-white/10 pt-4 mb-2" />
          <button className="sidebar-link">
            <Settings className="h-[18px] w-[18px]" />
            <span>Ayarlar</span>
          </button>
          <button
            type="button"
            onClick={onThemeToggle}
            className="sidebar-link"
            aria-label={theme === 'dark' ? 'Acik moda gec' : 'Koyu moda gec'}
            title={theme === 'dark' ? 'Acik mod' : 'Koyu mod'}
          >
            {theme === 'dark' ? <Sun className="h-[18px] w-[18px]" /> : <Moon className="h-[18px] w-[18px]" />}
            <span>{theme === 'dark' ? 'Acik mod' : 'Koyu mod'}</span>
          </button>
          
          {/* Platform Status */}
          <div className="mt-3 rounded-xl bg-white/5 border border-white/10 px-4 py-3">
            <p className="text-xs text-slate-400">Platform Durumu</p>
            <div className="flex items-center gap-2 mt-1.5">
              <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse-dot" />
              <span className="text-sm font-medium text-emerald-400">Aktif</span>
            </div>
          </div>

          {/* Logout Button */}
          {(user || data?.displayName) && (
            <button
              onClick={handleLogout}
              className="sidebar-link text-red-400 hover:bg-red-500/10"
            >
              <LogOut className="h-[18px] w-[18px]" />
              <span>Çıkış Yap</span>
            </button>
          )}
        </div>
      </aside>
    </>
  );
}
