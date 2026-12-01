import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  Briefcase,
  CheckSquare,
  FileText,
  History,
  LayoutDashboard,
  Menu,
  Moon,
  Plus,
  Presentation,
  RotateCcw,
  Search,
  Settings,
  Shield,
  Sun,
  Users,
  X,
} from 'lucide-react';
import { useCRM } from '../context/CRMContext';
import { DEAL_STAGES, STAGE_PROBABILITIES } from '../data/seedData';
import type { DealStage, PriorityType, StatusType, UserRole } from '../types/crm';
import { cn, formatCurrency, getTodayDateString } from '../utils/formatters';

interface LayoutProps {
  children: React.ReactNode;
}

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/pipeline', label: 'Pipeline', icon: Briefcase },
  { to: '/contacts', label: 'Contacts', icon: Users },
  { to: '/tasks', label: 'Tasks', icon: CheckSquare },
  { to: '/quotes', label: 'Quotes', icon: FileText },
  { to: '/audit', label: 'Audit & Trash', icon: History },
  { to: '/demo', label: 'Demo Sandbox', icon: Presentation },
  { to: '/settings', label: 'Data & Settings', icon: Settings },
];

const ROLES: UserRole[] = ['Admin', 'Sales Manager', 'Sales Rep'];

export function Layout({ children }: LayoutProps) {
  const {
    theme,
    toggleTheme,
    role,
    setRole,
    deals,
    contacts,
    companies,
    tasks,
    quotes,
    trash,
    quickCreateOpen,
    quickCreateDefaultTab,
    openQuickCreate,
    closeQuickCreate,
    toast,
    dismissToast,
    rollbackAuditEntry,
  } = useCRM();

  const location = useLocation();
  const navigate = useNavigate();

  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Close mobile drawer on route change
  useEffect(() => {
    setMobileNavOpen(false);
    setSearchFocused(false);
  }, [location.pathname]);

  // Global keyboard shortcuts: "/" focuses search, "N" opens Quick Create, "Escape" closes overlays
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isEditing =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if (e.key === 'Escape') {
        if (quickCreateOpen) closeQuickCreate();
        if (searchFocused) {
          setSearchFocused(false);
          searchInputRef.current?.blur();
        }
        return;
      }

      if (isEditing || e.metaKey || e.ctrlKey || e.altKey) return;

      if (e.key === '/') {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (e.key === 'n' || e.key === 'N') {
        e.preventDefault();
        openQuickCreate('deal');
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [closeQuickCreate, openQuickCreate, quickCreateOpen, searchFocused]);

  // Contextual breadcrumb
  const breadcrumb = useMemo(() => {
    const path = location.pathname;
    if (path.startsWith('/deals/')) {
      const dealId = path.replace('/deals/', '');
      const deal = deals.find((d) => d.id === dealId);
      return {
        parentLabel: 'Pipeline',
        parentTo: '/pipeline',
        current: deal ? deal.title : 'Deal Record',
      };
    }
    if (path.startsWith('/contacts/')) {
      const contactId = path.replace('/contacts/', '');
      const contact = contacts.find((c) => c.id === contactId);
      return {
        parentLabel: 'Contacts',
        parentTo: '/contacts',
        current: contact ? `${contact.firstName} ${contact.lastName}` : 'Contact Profile',
      };
    }
    const found = NAV_ITEMS.find((item) => path.startsWith(item.to));
    return {
      parentLabel: null,
      parentTo: null,
      current: found ? found.label : 'Dashboard',
    };
  }, [contacts, deals, location.pathname]);

  // Global quick search results
  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    const results: Array<{
      id: string;
      type: string;
      title: string;
      subtitle: string;
      to: string;
    }> = [];

    deals
      .filter((d) => d.title.toLowerCase().includes(q) || d.stage.toLowerCase().includes(q))
      .slice(0, 4)
      .forEach((d) => {
        results.push({
          id: `deal-${d.id}`,
          type: 'Deal',
          title: d.title,
          subtitle: `${d.stage} · ${formatCurrency(d.value)}`,
          to: `/deals/${d.id}`,
        });
      });

    contacts
      .filter(
        (c) =>
          `${c.firstName} ${c.lastName}`.toLowerCase().includes(q) ||
          c.email.toLowerCase().includes(q) ||
          c.title.toLowerCase().includes(q)
      )
      .slice(0, 4)
      .forEach((c) => {
        const comp = companies.find((co) => co.id === c.companyId);
        results.push({
          id: `cont-${c.id}`,
          type: 'Contact',
          title: `${c.firstName} ${c.lastName}`,
          subtitle: `${c.title}${comp ? ` · ${comp.name}` : ''}`,
          to: `/contacts/${c.id}`,
        });
      });

    tasks
      .filter((t) => t.title.toLowerCase().includes(q))
      .slice(0, 3)
      .forEach((t) => {
        results.push({
          id: `task-${t.id}`,
          type: 'Task',
          title: t.title,
          subtitle: `${t.status} · Due ${t.dueDate}`,
          to: '/tasks',
        });
      });

    quotes
      .filter(
        (qu) =>
          qu.quoteNumber.toLowerCase().includes(q) || qu.title.toLowerCase().includes(q)
      )
      .slice(0, 3)
      .forEach((qu) => {
        results.push({
          id: `quote-${qu.id}`,
          type: 'Quote',
          title: `${qu.quoteNumber} — ${qu.title}`,
          subtitle: qu.status,
          to: '/quotes',
        });
      });

    return results;
  }, [companies, contacts, deals, quotes, searchQuery, tasks]);

  const overdueTaskCount = useMemo(
    () => tasks.filter((t) => t.status === 'Late').length,
    [tasks]
  );

  return (
    <div className="min-h-screen flex bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Mobile Sidebar Backdrop */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-950/50 backdrop-blur-[1px] lg:hidden"
          onClick={() => setMobileNavOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Left Sidebar Rail */}
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-50 w-[248px] flex flex-col border-r border-[var(--border-hairline)] bg-[var(--bg-surface)] transition-transform duration-200 lg:static lg:translate-x-0',
          mobileNavOpen ? 'translate-x-0' : '-translate-x-full'
        )}
      >
        {/* Clickable Brand Logo -> always navigates to /dashboard */}
        <div className="h-15 flex items-center justify-between px-5 border-b border-[var(--border-hairline)]">
          <Link
            to="/dashboard"
            className="flex items-center gap-2.5 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)] rounded-md"
            aria-label="Kestrel CRM Dashboard"
          >
            <span className="h-7 w-7 rounded-md bg-[var(--text-primary)] text-[var(--bg-surface)] flex items-center justify-center font-display font-bold text-sm tracking-tight shrink-0">
              K
            </span>
            <span className="font-display font-bold text-[17px] tracking-tight text-[var(--text-primary)] whitespace-nowrap shrink-0">
              Kestrel
            </span>
          </Link>
          <button
            type="button"
            onClick={() => setMobileNavOpen(false)}
            className="lg:hidden p-1.5 rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            aria-label="Close navigation menu"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto" aria-label="Main CRM navigation">
          {NAV_ITEMS.map(({ to, label, icon: Icon }) => {
            const isActive =
              location.pathname === to ||
              (to === '/pipeline' && location.pathname.startsWith('/deals/')) ||
              (to === '/contacts' && location.pathname.startsWith('/contacts/'));
            return (
              <NavLink
                key={to}
                to={to}
                className={cn(
                  'flex items-center justify-between px-3 py-2 rounded-md text-sm font-medium whitespace-nowrap transition-colors',
                  isActive
                    ? 'bg-[var(--accent-soft)] text-[var(--accent-primary)]'
                    : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]'
                )}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">{label}</span>
                </span>
                {to === '/tasks' && overdueTaskCount > 0 && (
                  <span className="font-mono-tabular text-[11px] font-medium text-[#DC2626] dark:text-[#F87171]">
                    {overdueTaskCount}
                  </span>
                )}
                {to === '/audit' && trash.length > 0 && (
                  <span className="font-mono-tabular text-[11px] text-[var(--text-muted)]">
                    {trash.length}
                  </span>
                )}
              </NavLink>
            );
          })}
        </nav>

        {/* Bottom Workspace Controls: Role Switcher + Theme + Shortcuts Hint */}
        <div className="p-4 border-t border-[var(--border-hairline)] space-y-3">
          <div>
            <label
              htmlFor="role-switcher"
              className="flex items-center gap-1.5 text-[11px] font-medium text-[var(--text-muted)] mb-1.5"
            >
              <Shield className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Active Role</span>
            </label>
            <select
              id="role-switcher"
              value={role}
              onChange={(e) => setRole(e.target.value as UserRole)}
              className="w-full h-9 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 text-xs font-medium text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)]"
            >
              {ROLES.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center justify-between pt-1">
            <button
              type="button"
              onClick={toggleTheme}
              className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] whitespace-nowrap shrink-0"
              aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
            >
              {theme === 'dark' ? (
                <>
                  <Sun className="h-3.5 w-3.5" />
                  <span>Light Mode</span>
                </>
              ) : (
                <>
                  <Moon className="h-3.5 w-3.5" />
                  <span>Dark Mode</span>
                </>
              )}
            </button>
            <span className="text-[11px] font-mono-tabular text-[var(--text-muted)]">
              / · N
            </span>
          </div>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 h-15 flex items-center justify-between gap-4 px-4 sm:px-6 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)]/95 backdrop-blur-sm">
          {/* Left: Mobile Menu + Breadcrumb */}
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden p-2 -ml-2 rounded-md text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              {breadcrumb.parentLabel && breadcrumb.parentTo ? (
                <>
                  <Link
                    to={breadcrumb.parentTo}
                    className="text-[var(--text-muted)] hover:text-[var(--text-primary)] whitespace-nowrap shrink-0"
                  >
                    {breadcrumb.parentLabel}
                  </Link>
                  <span className="text-[var(--text-muted)]">/</span>
                  <span className="font-semibold text-[var(--text-primary)] truncate">
                    {breadcrumb.current}
                  </span>
                </>
              ) : (
                <span className="font-display font-semibold text-base text-[var(--text-primary)] truncate">
                  {breadcrumb.current}
                </span>
              )}
            </div>
          </div>

          {/* Center-Right: Global Quick Search + Single Primary Action */}
          <div className="flex items-center gap-3 shrink-0">
            <div className="relative hidden sm:block w-64 md:w-80">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--text-muted)]"
                aria-hidden="true"
              />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onFocus={() => setSearchFocused(true)}
                onBlur={() => window.setTimeout(() => setSearchFocused(false), 180)}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search deals, contacts, quotes… (/)"
                className="w-full h-9 pl-9 pr-8 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)] focus:border-transparent"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  aria-label="Clear search"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}

              {/* Live Search Dropdown */}
              {searchFocused && searchQuery.trim().length > 0 && (
                <div className="absolute right-0 mt-1.5 w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] shadow-lg overflow-hidden z-50">
                  {searchResults.length === 0 ? (
                    <div className="px-4 py-5 text-xs text-center text-[var(--text-muted)]">
                      No matching records for &ldquo;{searchQuery}&rdquo;
                    </div>
                  ) : (
                    <ul className="divide-y divide-[var(--border-hairline)] max-h-80 overflow-y-auto">
                      {searchResults.map((item) => (
                        <li key={item.id}>
                          <button
                            type="button"
                            onMouseDown={(e) => {
                              e.preventDefault();
                              navigate(item.to);
                              setSearchQuery('');
                              setSearchFocused(false);
                            }}
                            className="w-full px-3.5 py-2.5 text-left hover:bg-[var(--bg-subtle)] flex items-start justify-between gap-3"
                          >
                            <div className="min-w-0">
                              <p className="text-xs font-medium text-[var(--text-primary)] truncate">
                                {item.title}
                              </p>
                              <p className="text-[11px] text-[var(--text-muted)] truncate mt-0.5">
                                {item.subtitle}
                              </p>
                            </div>
                            <span className="text-[11px] font-mono-tabular text-[var(--text-muted)] shrink-0">
                              {item.type}
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => openQuickCreate('deal')}
              className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-md bg-[var(--accent-primary)] hover:bg-[var(--accent-hover)] text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Quick Create</span>
            </button>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 py-6">
          {children}
        </main>
      </div>

      {/* Quick Create Modal (Triggered via button or 'N' key) */}
      {quickCreateOpen && (
        <QuickCreateModal
          defaultTab={quickCreateDefaultTab}
          onClose={closeQuickCreate}
        />
      )}

      {/* Non-blocking Toast Banner with 1-Click Undo */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 max-w-md flex items-center gap-3 px-4 py-3 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-lg text-sm text-[var(--text-primary)]"
        >
          <span className="text-xs font-medium">{toast.message}</span>
          {toast.undoAuditId && (
            <button
              type="button"
              onClick={() => {
                rollbackAuditEntry(toast.undoAuditId!);
                dismissToast();
              }}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent-primary)] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Undo</span>
            </button>
          )}
          <button
            type="button"
            onClick={dismissToast}
            className="text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            aria-label="Dismiss notification"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}

function QuickCreateModal({
  defaultTab,
  onClose,
}: {
  defaultTab: 'deal' | 'contact' | 'company' | 'task';
  onClose: () => void;
}) {
  const {
    companies,
    contacts,
    deals,
    addCompany,
    addDeal,
    addContact,
    addTask,
    findDuplicateEmail,
    findDuplicateDomain,
    activeRepName,
  } = useCRM();

  const [tab, setTab] = useState<'deal' | 'contact' | 'company' | 'task'>(defaultTab);

  // Deal form
  const [dealTitle, setDealTitle] = useState('');
  const [dealCompanyId, setDealCompanyId] = useState(companies[0]?.id ?? '');
  const [dealContactId, setDealContactId] = useState(contacts[0]?.id ?? '');
  const [dealValue, setDealValue] = useState('');
  const [dealStage, setDealStage] = useState<DealStage>('Discovery');
  const [dealCloseDate, setDealCloseDate] = useState(getTodayDateString());
  const [dealPriority, setDealPriority] = useState<PriorityType>('Average');
  const [dealOwner, setDealOwner] = useState(activeRepName);

  // Contact form
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [contactTitle, setContactTitle] = useState('');
  const [contactCompanyId, setContactCompanyId] = useState(companies[0]?.id ?? '');
  const [contactOwner, setContactOwner] = useState(activeRepName);
  const [contactPriority, setContactPriority] = useState<PriorityType>('Average');

  // Company form
  const [companyName, setCompanyName] = useState('');
  const [companyDomain, setCompanyDomain] = useState('');
  const [companyIndustry, setCompanyIndustry] = useState('');
  const [companyLocation, setCompanyLocation] = useState('');
  const [companySize, setCompanySize] = useState('');
  const [companyRevenue, setCompanyRevenue] = useState('');

  // Task form
  const [taskTitle, setTaskTitle] = useState('');
  const [taskDesc, setTaskDesc] = useState('');
  const [taskDue, setTaskDue] = useState(getTodayDateString());
  const [taskPriority, setTaskPriority] = useState<PriorityType>('Critical');
  const [taskDealId, setTaskDealId] = useState(deals[0]?.id ?? '');
  const [taskOwner, setTaskOwner] = useState(activeRepName);

  const duplicateEmailMatch = tab === 'contact' ? findDuplicateEmail(email) : undefined;
  const duplicateDomainMatch = tab === 'company' ? findDuplicateDomain(companyDomain) : undefined;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (tab === 'deal') {
      if (!dealTitle.trim()) return;
      addDeal({
        title: dealTitle.trim(),
        companyId: dealCompanyId,
        contactId: dealContactId,
        stage: dealStage,
        value: Math.max(0, Number(dealValue) || 0),
        probability: STAGE_PROBABILITIES[dealStage],
        expectedCloseDate: dealCloseDate,
        owner: dealOwner.trim() || activeRepName,
        status: 'On Time' as StatusType,
        priority: dealPriority,
      });
      onClose();
    } else if (tab === 'contact') {
      if (!firstName.trim() || !email.trim()) return;
      addContact({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        email: email.trim(),
        phone: phone.trim(),
        title: contactTitle.trim() || 'Stakeholder',
        companyId: contactCompanyId,
        owner: contactOwner.trim() || activeRepName,
        status: 'On Time',
        priority: contactPriority,
        lastContactedAt: new Date().toISOString(),
      });
      onClose();
    } else if (tab === 'company') {
      if (!companyName.trim() || !companyDomain.trim()) return;
      addCompany({
        name: companyName.trim(),
        domain: companyDomain.trim(),
        industry: companyIndustry.trim() || 'General',
        size: companySize.trim() || 'Not specified',
        annualRevenue: Math.max(0, Number(companyRevenue) || 0),
        location: companyLocation.trim() || 'Not specified',
        status: 'On Time',
        priority: 'Average',
      });
      onClose();
    } else {
      if (!taskTitle.trim()) return;
      addTask({
        title: taskTitle.trim(),
        description: taskDesc.trim(),
        dueDate: taskDue,
        status: 'On Time',
        priority: taskPriority,
        owner: taskOwner.trim() || activeRepName,
        relatedDealId: taskDealId || undefined,
      });
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/55 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] shadow-xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="quick-create-title"
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--border-hairline)]">
          <h2 id="quick-create-title" className="font-display text-base font-semibold">
            Quick Create
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Segmented Type Selector */}
        <div className="px-5 pt-4">
          <div className="grid grid-cols-4 gap-1 p-1 rounded-md bg-[var(--bg-subtle)]">
            {(['deal', 'contact', 'company', 'task'] as const).map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setTab(item)}
                className={cn(
                  'py-1.5 text-xs font-semibold rounded-[5px] capitalize cursor-pointer',
                  tab === item
                    ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                )}
              >
                {item}
              </button>
            ))}
          </div>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {tab === 'deal' && (
            <>
              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                  Deal Name
                </label>
                <input
                  required
                  autoFocus
                  type="text"
                  value={dealTitle}
                  onChange={(e) => setDealTitle(e.target.value)}
                  placeholder="Enter deal name"
                  className="w-full h-9 px-3 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)]"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                    Value (USD)
                  </label>
                  <input
                    required
                    type="number"
                    min={0}
                    value={dealValue}
                    onChange={(e) => setDealValue(e.target.value)}
                    placeholder="0"
                    className="w-full h-9 px-3 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm font-mono-tabular focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                    Stage
                  </label>
                  <select
                    value={dealStage}
                    onChange={(e) => setDealStage(e.target.value as DealStage)}
                    className="w-full h-9 px-2.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm"
                  >
                    {DEAL_STAGES.map((s) => (
                      <option key={s} value={s}>
                        {s} ({STAGE_PROBABILITIES[s]}%)
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                    Company (Optional)
                  </label>
                  <select
                    value={dealCompanyId}
                    onChange={(e) => setDealCompanyId(e.target.value)}
                    className="w-full h-9 px-2.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm"
                  >
                    <option value="">None</option>
                    {companies.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                    Primary Contact (Optional)
                  </label>
                  <select
                    value={dealContactId}
                    onChange={(e) => setDealContactId(e.target.value)}
                    className="w-full h-9 px-2.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm"
                  >
                    <option value="">None</option>
                    {contacts.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.firstName} {c.lastName}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                    Close Date
                  </label>
                  <input
                    type="date"
                    value={dealCloseDate}
                    onChange={(e) => setDealCloseDate(e.target.value)}
                    className="w-full h-9 px-2.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs font-mono-tabular"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                    Priority
                  </label>
                  <select
                    value={dealPriority}
                    onChange={(e) => setDealPriority(e.target.value as PriorityType)}
                    className="w-full h-9 px-2.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs"
                  >
                    <option value="Critical">Critical</option>
                    <option value="Average">Average</option>
                    <option value="Least Priority">Least Priority</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                    Owner
                  </label>
                  <input
                    type="text"
                    value={dealOwner}
                    onChange={(e) => setDealOwner(e.target.value)}
                    placeholder="Owner name"
                    className="w-full h-9 px-2.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs"
                  />
                </div>
              </div>
            </>
          )}

          {tab === 'contact' && (
            <>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                    First Name
                  </label>
                  <input
                    required
                    autoFocus
                    type="text"
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    className="w-full h-9 px-3 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                    Last Name
                  </label>
                  <input
                    required
                    type="text"
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    className="w-full h-9 px-3 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                  Work Email
                </label>
                <input
                  required
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@company.com"
                  className="w-full h-9 px-3 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm"
                />
                {duplicateEmailMatch && (
                  <p className="mt-1 text-xs text-[#DC2626] dark:text-[#F87171]">
                    Duplicate detected: {duplicateEmailMatch.firstName}{' '}
                    {duplicateEmailMatch.lastName} already uses this email.
                  </p>
                )}
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                    Job Title
                  </label>
                  <input
                    type="text"
                    value={contactTitle}
                    onChange={(e) => setContactTitle(e.target.value)}
                    placeholder="Role or title"
                    className="w-full h-9 px-3 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                    Phone
                  </label>
                  <input
                    type="text"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+1 (555) 000-0000"
                    className="w-full h-9 px-3 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm"
                  />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                    Company
                  </label>
                  <select
                    value={contactCompanyId}
                    onChange={(e) => setContactCompanyId(e.target.value)}
                    className="w-full h-9 px-2.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs"
                  >
                    <option value="">None</option>
                    {companies.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                    Priority
                  </label>
                  <select
                    value={contactPriority}
                    onChange={(e) => setContactPriority(e.target.value as PriorityType)}
                    className="w-full h-9 px-2.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs"
                  >
                    <option value="Critical">Critical</option>
                    <option value="Average">Average</option>
                    <option value="Least Priority">Least Priority</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                    Owner
                  </label>
                  <input
                    type="text"
                    value={contactOwner}
                    onChange={(e) => setContactOwner(e.target.value)}
                    className="w-full h-9 px-2.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs"
                  />
                </div>
              </div>
            </>
          )}

          {tab === 'company' && (
            <>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                    Company Name
                  </label>
                  <input
                    required
                    autoFocus
                    type="text"
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    placeholder="Enter company name"
                    className="w-full h-9 px-3 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                    Domain
                  </label>
                  <input
                    required
                    type="text"
                    value={companyDomain}
                    onChange={(e) => setCompanyDomain(e.target.value)}
                    placeholder="company.com"
                    className="w-full h-9 px-3 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm"
                  />
                  {duplicateDomainMatch && (
                    <p className="mt-1 text-xs text-[#DC2626] dark:text-[#F87171]">
                      Domain already belongs to {duplicateDomainMatch.name}.
                    </p>
                  )}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                    Industry
                  </label>
                  <input
                    type="text"
                    value={companyIndustry}
                    onChange={(e) => setCompanyIndustry(e.target.value)}
                    placeholder="e.g., Manufacturing"
                    className="w-full h-9 px-3 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                    Location
                  </label>
                  <input
                    type="text"
                    value={companyLocation}
                    onChange={(e) => setCompanyLocation(e.target.value)}
                    placeholder="City, Country"
                    className="w-full h-9 px-3 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                    Company Size
                  </label>
                  <input
                    type="text"
                    value={companySize}
                    onChange={(e) => setCompanySize(e.target.value)}
                    placeholder="e.g., 50 employees"
                    className="w-full h-9 px-3 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                    Annual Revenue (USD)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={companyRevenue}
                    onChange={(e) => setCompanyRevenue(e.target.value)}
                    placeholder="0"
                    className="w-full h-9 px-3 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm font-mono-tabular"
                  />
                </div>
              </div>
            </>
          )}

          {tab === 'task' && (
            <>
              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                  Follow-up Action
                </label>
                <input
                  required
                  autoFocus
                  type="text"
                  value={taskTitle}
                  onChange={(e) => setTaskTitle(e.target.value)}
                  placeholder="Enter next follow-up task"
                  className="w-full h-9 px-3 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                  Notes
                </label>
                <textarea
                  rows={2}
                  value={taskDesc}
                  onChange={(e) => setTaskDesc(e.target.value)}
                  className="w-full p-2.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm resize-none"
                />
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                    Due Date
                  </label>
                  <input
                    required
                    type="date"
                    value={taskDue}
                    onChange={(e) => setTaskDue(e.target.value)}
                    className="w-full h-9 px-2 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs font-mono-tabular"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                    Priority
                  </label>
                  <select
                    value={taskPriority}
                    onChange={(e) => setTaskPriority(e.target.value as PriorityType)}
                    className="w-full h-9 px-2 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs"
                  >
                    <option value="Critical">Critical</option>
                    <option value="Average">Average</option>
                    <option value="Least Priority">Least Priority</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                    Linked Deal
                  </label>
                  <select
                    value={taskDealId}
                    onChange={(e) => setTaskDealId(e.target.value)}
                    className="w-full h-9 px-2 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs"
                  >
                    <option value="">None</option>
                    {deals.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.title}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                    Owner
                  </label>
                  <input
                    type="text"
                    value={taskOwner}
                    onChange={(e) => setTaskOwner(e.target.value)}
                    className="w-full h-9 px-2 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs"
                  />
                </div>
              </div>
            </>
          )}

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--border-hairline)]">
            <button
              type="button"
              onClick={onClose}
              className="h-9 px-4 rounded-md border border-[var(--border-hairline)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="h-9 px-4 rounded-md bg-[var(--accent-primary)] hover:bg-[var(--accent-hover)] text-white text-xs font-semibold cursor-pointer"
            >
              Save {tab.charAt(0).toUpperCase() + tab.slice(1)}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
