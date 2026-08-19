import { Activity, AppWindow, BarChart3, Bug, ChevronDown, FileText, Gauge, Globe2, LayoutDashboard, Link2, LogOut, Mail, Menu, MonitorCog, Palette, PanelLeftClose, Search, Settings, Shield, SlidersHorizontal, Smartphone, Video, WalletCards, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Navigate, NavLink, Outlet } from 'react-router';
import { useAdminAuth } from './AdminAuth';

const groups = [
  { label: 'Overview', items: [['Dashboard', '/admin', LayoutDashboard], ['Analytics', '/admin/analytics', BarChart3], ['Downloads', '/admin/downloads', BarChart3]] },
  { label: 'Management', items: [['Downloader', '/admin/downloader', SlidersHorizontal], ['Providers', '/admin/providers', Video], ['Pages & posts', '/admin/content/pages', FileText], ['Messages', '/admin/messages', Mail], ['Website errors', '/admin/errors', Bug]] },
  { label: 'Growth', items: [['SEO', '/admin/seo', Search], ['Analytics setup', '/admin/analytics-settings', BarChart3], ['Monetization', '/admin/monetization', WalletCards], ['External app', '/admin/external-app', Smartphone], ['Navigation links', '/admin/navigation', Link2]] },
  { label: 'Website', items: [['General settings', '/admin/settings', Settings], ['Contact notifications', '/admin/contact-settings', Mail], ['Appearance', '/admin/appearance', Palette], ['PWA', '/admin/pwa', AppWindow], ['Maintenance', '/admin/maintenance', MonitorCog]] },
  { label: 'Security & system', items: [['Security', '/admin/security', Shield], ['Audit logs', '/admin/audit', Activity], ['System health', '/admin/system', Gauge]] },
] as const;

export function AdminLayout() {
  const auth = useAdminAuth(); const [open, setOpen] = useState(false); const [collapsed, setCollapsed] = useState(false);
  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === 'Escape') setOpen(false); };
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', closeOnEscape);
    return () => { document.body.style.overflow = previousOverflow; window.removeEventListener('keydown', closeOnEscape); };
  }, [open]);
  if (auth.loading) return <div className="page-loading">Checking secure session…</div>;
  if (!auth.admin) return <Navigate to="/admin/login" replace/>;
  return <div className={`admin-shell ${collapsed ? 'collapsed' : ''}`}>
    {open&&<button className="admin-backdrop" aria-label="Close navigation" onClick={()=>setOpen(false)}/>}
    <aside id="admin-navigation" className={open ? 'admin-sidebar open' : 'admin-sidebar'}><div className="admin-sidebar-head"><NavLink to="/admin" className="brand"><img src="/logo.svg" alt=""/><span>4K <b>Visual</b><small>ADMIN</small></span></NavLink><button onClick={() => setOpen(false)} className="icon-button admin-close" aria-label="Close navigation"><X/></button></div><nav>{groups.map((group) => <div className="admin-nav-group" key={group.label}><span>{group.label}</span>{group.items.map(([label, to, Icon]) => <NavLink key={to} to={to} end={to === '/admin'} onClick={() => setOpen(false)} title={collapsed?label:undefined}><Icon/><b>{label}</b></NavLink>)}</div>)}</nav><div className="admin-account"><div className="admin-avatar">A</div><div><b>Super Admin</b><span>{auth.admin.email}</span></div><button onClick={() => void auth.logout()} title="Sign out" aria-label="Sign out"><LogOut/></button></div></aside>
    <section className="admin-main"><header className="admin-topbar"><button className="icon-button admin-mobile-menu" onClick={() => setOpen(true)} aria-label="Open navigation" aria-controls="admin-navigation" aria-expanded={open}><Menu/></button><button className="icon-button collapse-button" onClick={() => setCollapsed(!collapsed)} aria-label={collapsed?'Expand navigation':'Collapse navigation'}><PanelLeftClose/></button><div className="admin-status"><span/><b>System online</b></div><a href="/" target="_blank" rel="noreferrer"><Globe2/><span>View website</span></a><button className="icon-button account-menu-button" aria-label="Account menu"><ChevronDown/></button></header><div className="admin-content"><Outlet/></div></section>
  </div>;
}
