import React, { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  Building2,
  EyeOff,
  Plus,
  Send,
  Trash2,
  Users,
} from 'lucide-react';
import { PriorityBadge, StatusBadge } from '../components/Badges';
import { useCRM } from '../context/CRMContext';
import type { PriorityType, StatusType } from '../types/crm';
import {
  cn,
  formatCurrency,
  formatShortDate,
  formatTimestamp,
  maskFieldByRole,
  normalizeDomain,
} from '../utils/formatters';

export function ContactsPage() {
  const { id } = useParams<{ id?: string }>();
  if (id) {
    return <ContactDetailView contactId={id} />;
  }
  return <DirectoryView />;
}

function DirectoryView() {
  const {
    contacts,
    companies,
    deals,
    role,
    activeRepName,
    duplicateEmailsCount,
    duplicateDomainsCount,
    findDuplicateDomain,
    addCompany,
    softDeleteEntity,
    openQuickCreate,
  } = useCRM();

  const [activeTab, setActiveTab] = useState<'contacts' | 'companies'>('contacts');
  const [search, setSearch] = useState('');
  const [priorityFilter, setPriorityFilter] = useState<PriorityType | 'All'>('All');
  const [showCompanyForm, setShowCompanyForm] = useState(false);

  // Add Company modal state
  const [compName, setCompName] = useState('');
  const [compDomain, setCompDomain] = useState('');
  const [compIndustry, setCompIndustry] = useState('');
  const [compSize, setCompSize] = useState('');
  const [compLocation, setCompLocation] = useState('');
  const [compRevenue, setCompRevenue] = useState('');

  const duplicateDomainMatch = findDuplicateDomain(compDomain);

  // Compute duplicate email / domain sets for live row warnings
  const duplicateEmailSet = useMemo(() => {
    const counts = new Map<string, number>();
    contacts.forEach((c) => {
      const key = c.email.trim().toLowerCase();
      counts.set(key, (counts.get(key) ?? 0) + 1);
    });
    const set = new Set<string>();
    counts.forEach((v, k) => {
      if (v > 1) set.add(k);
    });
    return set;
  }, [contacts]);

  const duplicateDomainSet = useMemo(() => {
    const counts = new Map<string, number>();
    companies.forEach((c) => {
      const key = normalizeDomain(c.domain);
      counts.set(key, (counts.get(key) ?? 0) + 1);
    });
    const set = new Set<string>();
    counts.forEach((v, k) => {
      if (v > 1) set.add(k);
    });
    return set;
  }, [companies]);

  const filteredContacts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return contacts.filter((c) => {
      if (priorityFilter !== 'All' && c.priority !== priorityFilter) return false;
      if (!q) return true;
      const comp = companies.find((co) => co.id === c.companyId);
      return `${c.firstName} ${c.lastName} ${c.email} ${c.title} ${comp?.name ?? ''} ${c.owner}`
        .toLowerCase()
        .includes(q);
    });
  }, [companies, contacts, priorityFilter, search]);

  const filteredCompanies = useMemo(() => {
    const q = search.trim().toLowerCase();
    return companies.filter((c) => {
      if (priorityFilter !== 'All' && c.priority !== priorityFilter) return false;
      if (!q) return true;
      return `${c.name} ${c.domain} ${c.industry} ${c.location}`.toLowerCase().includes(q);
    });
  }, [companies, priorityFilter, search]);

  const handleCreateCompany = (e: React.FormEvent) => {
    e.preventDefault();
    if (!compName.trim() || !compDomain.trim()) return;
    addCompany({
      name: compName.trim(),
      domain: compDomain.trim(),
      industry: compIndustry.trim(),
      size: compSize.trim(),
      annualRevenue: Math.max(0, Number(compRevenue) || 0),
      location: compLocation.trim(),
      status: 'On Time',
      priority: 'Average',
    });
    setCompName('');
    setCompDomain('');
    setShowCompanyForm(false);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">
            Contacts &amp; Companies
          </h1>
          <p className="text-sm text-[var(--text-secondary)] mt-0.5">
            {contacts.length} people · {companies.length} linked accounts
            {role === 'Sales Rep' && (
              <span> · Sensitive contact details for other reps&apos; leads are masked</span>
            )}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {activeTab === 'contacts' ? (
            <button
              type="button"
              onClick={() => openQuickCreate('contact')}
              className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-md bg-[var(--accent-primary)] hover:bg-[var(--accent-hover)] text-white text-xs font-semibold cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>New Contact</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setShowCompanyForm((prev) => !prev)}
              className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-md bg-[var(--accent-primary)] hover:bg-[var(--accent-hover)] text-white text-xs font-semibold cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>New Company</span>
            </button>
          )}
        </div>
      </div>

      {/* Duplicate Detection Banner */}
      {(duplicateEmailsCount > 0 || duplicateDomainsCount > 0) && (
        <div className="flex items-center gap-3 px-4 py-3 rounded-lg border border-[#D97706]/35 bg-[#D97706]/[0.08] text-xs text-[#92400E] dark:text-[#FCD34D]">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>
            Duplicate hygiene check flagged{' '}
            <strong className="font-mono-tabular">{duplicateEmailsCount}</strong> duplicate email(s)
            and <strong className="font-mono-tabular">{duplicateDomainsCount}</strong> duplicate
            company domain(s). Affected rows are highlighted below.
          </span>
        </div>
      )}

      {/* Inline New Company Drawer */}
      {showCompanyForm && activeTab === 'companies' && (
        <form
          onSubmit={handleCreateCompany}
          className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-semibold">Add Account</h2>
            <button
              type="button"
              onClick={() => setShowCompanyForm(false)}
              className="text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              Close
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                Company Name
              </label>
              <input
                required
                type="text"
                value={compName}
                onChange={(e) => setCompName(e.target.value)}
                placeholder="Apex Freight Corp"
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
                value={compDomain}
                onChange={(e) => setCompDomain(e.target.value)}
                placeholder="apexfreight.com"
                className="w-full h-9 px-3 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm"
              />
              {duplicateDomainMatch && (
                <p className="mt-1 text-[11px] text-[#DC2626] dark:text-[#F87171]">
                  Domain already registered to {duplicateDomainMatch.name}.
                </p>
              )}
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                Industry
              </label>
              <input
                type="text"
                value={compIndustry}
                onChange={(e) => setCompIndustry(e.target.value)}
                className="w-full h-9 px-3 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                Location
              </label>
              <input
                type="text"
                value={compLocation}
                onChange={(e) => setCompLocation(e.target.value)}
                className="w-full h-9 px-3 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                Headcount
              </label>
              <input
                type="text"
                value={compSize}
                onChange={(e) => setCompSize(e.target.value)}
                className="w-full h-9 px-3 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                Annual Revenue (USD)
              </label>
              <input
                type="number"
                value={compRevenue}
                onChange={(e) => setCompRevenue(e.target.value)}
                className="w-full h-9 px-3 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm font-mono-tabular"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowCompanyForm(false)}
              className="h-8 px-3 rounded-md border border-[var(--border-hairline)] text-xs cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="h-8 px-4 rounded-md bg-[var(--accent-primary)] text-white text-xs font-semibold cursor-pointer"
            >
              Save Account
            </button>
          </div>
        </form>
      )}

      {/* Segmented Directory Tabs & Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
        <div className="inline-flex items-center p-1 rounded-md bg-[var(--bg-subtle)]">
          <button
            type="button"
            onClick={() => setActiveTab('contacts')}
            className={cn(
              'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[5px] text-xs font-medium cursor-pointer',
              activeTab === 'contacts'
                ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                : 'text-[var(--text-secondary)]'
            )}
          >
            <Users className="h-3.5 w-3.5" />
            <span>Contacts ({contacts.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('companies')}
            className={cn(
              'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[5px] text-xs font-medium cursor-pointer',
              activeTab === 'companies'
                ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                : 'text-[var(--text-secondary)]'
            )}
          >
            <Building2 className="h-3.5 w-3.5" />
            <span>Companies ({companies.length})</span>
          </button>
        </div>

        <div className="flex items-center gap-2.5 flex-1 justify-end min-w-[240px]">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={`Search ${activeTab}…`}
            className="h-8 px-3 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs w-full max-w-xs"
          />
          <select
            aria-label="Filter by priority"
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value as PriorityType | 'All')}
            className="h-8 px-2.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs"
          >
            <option value="All">All Priorities</option>
            <option value="Critical">Critical</option>
            <option value="Average">Average</option>
            <option value="Least Priority">Least Priority</option>
          </select>
        </div>
      </div>

      {/* Contacts Table */}
      {activeTab === 'contacts' ? (
        <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[860px]">
            <thead>
              <tr className="border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)]/60 text-xs font-medium text-[var(--text-muted)]">
                <th className="py-2.5 px-4">Contact</th>
                <th className="py-2.5 px-3">Company</th>
                <th className="py-2.5 px-3">Email &amp; Direct Line</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3">Priority</th>
                <th className="py-2.5 px-3">Owner</th>
                <th className="py-2.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-hairline)] text-xs">
              {filteredContacts.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-[var(--text-muted)]">
                    No contacts found.
                  </td>
                </tr>
              ) : (
                filteredContacts.map((contact) => {
                  const company = companies.find((co) => co.id === contact.companyId);
                  const maskedEmail = maskFieldByRole(
                    contact.email,
                    'email',
                    role,
                    contact.owner,
                    activeRepName
                  );
                  const maskedPhone = maskFieldByRole(
                    contact.phone,
                    'phone',
                    role,
                    contact.owner,
                    activeRepName
                  );
                  const isDupEmail = duplicateEmailSet.has(contact.email.trim().toLowerCase());
                  const linkedDealCount = deals.filter((d) => d.contactId === contact.id).length;

                  return (
                    <tr key={contact.id} className="hover:bg-[var(--bg-subtle)]/40">
                      <td className="py-3 px-4">
                        <Link
                          to={`/contacts/${contact.id}`}
                          className="font-semibold text-[var(--text-primary)] hover:text-[var(--accent-primary)]"
                        >
                          {contact.firstName} {contact.lastName}
                        </Link>
                        <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                          {contact.title} · {linkedDealCount} deal{linkedDealCount === 1 ? '' : 's'}
                        </p>
                      </td>
                      <td className="py-3 px-3">
                        <p className="font-medium text-[var(--text-primary)]">
                          {company?.name ?? '—'}
                        </p>
                        <p className="text-[11px] font-mono-tabular text-[var(--text-muted)]">
                          {company?.domain ?? ''}
                        </p>
                      </td>
                      <td className="py-3 px-3">
                        <div className="flex items-center gap-1.5 font-mono-tabular">
                          <span>{maskedEmail.display}</span>
                          {maskedEmail.isMasked && (
                            <span
                              title="Masked for Sales Rep role"
                              className="text-[var(--text-muted)]"
                            >
                              <EyeOff className="h-3 w-3" />
                            </span>
                          )}
                          {isDupEmail && (
                            <span className="text-[11px] font-sans font-semibold text-[#DC2626] dark:text-[#F87171]">
                              Duplicate
                            </span>
                          )}
                        </div>
                        <p className="font-mono-tabular text-[11px] text-[var(--text-muted)] mt-0.5">
                          {maskedPhone.display}
                        </p>
                      </td>
                      <td className="py-3 px-3">
                        <StatusBadge status={contact.status} compact />
                      </td>
                      <td className="py-3 px-3">
                        <PriorityBadge priority={contact.priority} compact />
                      </td>
                      <td className="py-3 px-3 text-[var(--text-secondary)]">{contact.owner}</td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <Link
                          to={`/contacts/${contact.id}`}
                          className="text-xs font-medium text-[var(--accent-primary)] hover:underline mr-3"
                        >
                          360°
                        </Link>
                        <button
                          type="button"
                          onClick={() => softDeleteEntity('contact', contact.id)}
                          className="p-1.5 rounded text-[var(--text-muted)] hover:text-[#DC2626] hover:bg-[#DC2626]/10 cursor-pointer"
                          aria-label={`Delete ${contact.firstName} ${contact.lastName}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      ) : (
        /* Companies Table */
        <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[820px]">
            <thead>
              <tr className="border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)]/60 text-xs font-medium text-[var(--text-muted)]">
                <th className="py-2.5 px-4">Company &amp; Domain</th>
                <th className="py-2.5 px-3">Industry &amp; Size</th>
                <th className="py-2.5 px-3 text-right">Annual Revenue</th>
                <th className="py-2.5 px-3 text-right">Pipeline Value</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3">Priority</th>
                <th className="py-2.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-hairline)] text-xs">
              {filteredCompanies.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-[var(--text-muted)]">
                    No companies added yet. Click &ldquo;New Company&rdquo; above to add your first
                    account.
                  </td>
                </tr>
              ) : (
                filteredCompanies.map((comp) => {
                  const compDeals = deals.filter((d) => d.companyId === comp.id);
                  const compPipeline = compDeals.reduce((sum, d) => sum + d.value, 0);
                  const isDupDomain = duplicateDomainSet.has(normalizeDomain(comp.domain));
                  return (
                    <tr key={comp.id} className="hover:bg-[var(--bg-subtle)]/40">
                      <td className="py-3 px-4">
                        <p className="font-semibold text-[var(--text-primary)]">{comp.name}</p>
                        <div className="flex items-center gap-2 mt-0.5">
                          <span className="font-mono-tabular text-[11px] text-[var(--text-muted)]">
                            {comp.domain}
                          </span>
                          {isDupDomain && (
                            <span className="text-[11px] font-semibold text-[#DC2626] dark:text-[#F87171]">
                              Duplicate Domain
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <p className="text-[var(--text-primary)]">{comp.industry || '—'}</p>
                        <p className="text-[11px] text-[var(--text-muted)]">
                          {comp.size || '—'} · {comp.location || '—'}
                        </p>
                      </td>
                      <td className="py-3 px-3 text-right font-mono-tabular">
                        {formatCurrency(comp.annualRevenue, true)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono-tabular font-semibold">
                        {formatCurrency(compPipeline)}
                      </td>
                      <td className="py-3 px-3">
                        <StatusBadge status={comp.status} compact />
                      </td>
                      <td className="py-3 px-3">
                        <PriorityBadge priority={comp.priority} compact />
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => softDeleteEntity('company', comp.id)}
                          className="p-1.5 rounded text-[var(--text-muted)] hover:text-[#DC2626] hover:bg-[#DC2626]/10 cursor-pointer"
                          aria-label={`Delete ${comp.name}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function ContactDetailView({ contactId }: { contactId: string }) {
  const {
    contacts,
    companies,
    deals,
    tasks,
    role,
    activeRepName,
    updateContact,
    addContactNote,
    findDuplicateEmail,
    softDeleteEntity,
  } = useCRM();

  const navigate = useNavigate();
  const contact = contacts.find((c) => c.id === contactId);
  const [noteInput, setNoteInput] = useState('');

  if (!contact) {
    return (
      <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-10 text-center space-y-3">
        <h1 className="font-display text-lg font-semibold">Contact not found</h1>
        <p className="text-sm text-[var(--text-muted)]">
          This contact may have been moved to Trash or removed.
        </p>
        <Link
          to="/contacts"
          className="inline-flex items-center h-9 px-4 rounded-md bg-[var(--accent-primary)] text-white text-xs font-semibold"
        >
          Return to Contacts
        </Link>
      </div>
    );
  }

  const company = companies.find((c) => c.id === contact.companyId);
  const linkedDeals = deals.filter((d) => d.contactId === contact.id);
  const linkedTasks = tasks.filter((t) => t.relatedContactId === contact.id);
  const maskedEmail = maskFieldByRole(contact.email, 'email', role, contact.owner, activeRepName);
  const maskedPhone = maskFieldByRole(contact.phone, 'phone', role, contact.owner, activeRepName);
  const dupEmail = findDuplicateEmail(contact.email, contact.id);

  const handleNoteSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteInput.trim()) return;
    addContactNote(contact.id, noteInput);
    setNoteInput('');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="mt-0.5 h-8 w-8 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] shrink-0 cursor-pointer"
            aria-label="Go back"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="font-display text-2xl font-bold tracking-tight">
                {contact.firstName} {contact.lastName}
              </h1>
              <StatusBadge status={contact.status} />
              <PriorityBadge priority={contact.priority} />
            </div>
            <p className="text-xs text-[var(--text-muted)] mt-1">
              {contact.title} {company ? `at ${company.name}` : ''} · Owner: {contact.owner}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            softDeleteEntity('contact', contact.id);
            navigate('/contacts');
          }}
          className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-md border border-[#DC2626]/30 text-[#DC2626] dark:text-[#F87171] hover:bg-[#DC2626]/10 text-xs font-medium whitespace-nowrap cursor-pointer"
        >
          <Trash2 className="h-3.5 w-3.5" />
          <span>Move to Trash</span>
        </button>
      </div>

      {dupEmail && (
        <div className="flex items-center gap-2.5 px-4 py-3 rounded-lg border border-[#DC2626]/30 bg-[#DC2626]/[0.08] text-xs text-[#DC2626] dark:text-[#F87171]">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>
            Duplicate email warning: {dupEmail.firstName} {dupEmail.lastName} shares{' '}
            <strong className="font-mono-tabular">{contact.email}</strong>.
          </span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Profile & Notes */}
        <div className="lg:col-span-7 space-y-5">
          <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
            <h2 className="font-display text-base font-semibold mb-4">Contact Profile</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">
                  Email {maskedEmail.isMasked && '(Masked for Sales Rep)'}
                </label>
                {maskedEmail.isMasked ? (
                  <div className="h-9 px-3 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-subtle)] flex items-center gap-2 text-sm font-mono-tabular text-[var(--text-muted)]">
                    <EyeOff className="h-3.5 w-3.5" />
                    <span>{maskedEmail.display}</span>
                  </div>
                ) : (
                  <input
                    type="email"
                    value={contact.email}
                    onChange={(e) => updateContact(contact.id, { email: e.target.value })}
                    className="w-full h-9 px-3 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm font-mono-tabular"
                  />
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">
                  Direct Phone {maskedPhone.isMasked && '(Masked for Sales Rep)'}
                </label>
                {maskedPhone.isMasked ? (
                  <div className="h-9 px-3 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-subtle)] flex items-center gap-2 text-sm font-mono-tabular text-[var(--text-muted)]">
                    <EyeOff className="h-3.5 w-3.5" />
                    <span>{maskedPhone.display}</span>
                  </div>
                ) : (
                  <input
                    type="text"
                    value={contact.phone}
                    onChange={(e) => updateContact(contact.id, { phone: e.target.value })}
                    className="w-full h-9 px-3 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm font-mono-tabular"
                  />
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">
                  Job Title
                </label>
                <input
                  type="text"
                  value={contact.title}
                  onChange={(e) => updateContact(contact.id, { title: e.target.value })}
                  className="w-full h-9 px-3 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">
                  Linked Company
                </label>
                <select
                  value={contact.companyId}
                  onChange={(e) => updateContact(contact.id, { companyId: e.target.value })}
                  className="w-full h-9 px-3 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm"
                >
                  {companies.map((co) => (
                    <option key={co.id} value={co.id}>
                      {co.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">
                  Status
                </label>
                <select
                  value={contact.status}
                  onChange={(e) =>
                    updateContact(contact.id, { status: e.target.value as StatusType })
                  }
                  className="w-full h-9 px-3 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm"
                >
                  <option value="On Time">On Time</option>
                  <option value="Pending">Pending</option>
                  <option value="Late">Late</option>
                  <option value="Done">Done</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">
                  Priority
                </label>
                <select
                  value={contact.priority}
                  onChange={(e) =>
                    updateContact(contact.id, { priority: e.target.value as PriorityType })
                  }
                  className="w-full h-9 px-3 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm"
                >
                  <option value="Critical">Critical</option>
                  <option value="Average">Average</option>
                  <option value="Least Priority">Least Priority</option>
                </select>
              </div>
            </div>
          </div>

          <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
            <h2 className="font-display text-base font-semibold mb-3">Interaction Notes</h2>
            <form onSubmit={handleNoteSubmit} className="flex gap-2 mb-4">
              <input
                type="text"
                value={noteInput}
                onChange={(e) => setNoteInput(e.target.value)}
                placeholder="Record meeting takeaway, objection, or commitment…"
                className="flex-1 h-9 px-3 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sm"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-md bg-[var(--accent-primary)] hover:bg-[var(--accent-hover)] text-white text-xs font-semibold cursor-pointer"
              >
                <Send className="h-3.5 w-3.5" />
                <span>Add Note</span>
              </button>
            </form>

            {contact.notes.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)] py-4">No notes logged yet.</p>
            ) : (
              <ul className="divide-y divide-[var(--border-hairline)]">
                {contact.notes.map((n) => (
                  <li key={n.id} className="py-3">
                    <p className="text-sm text-[var(--text-primary)]">{n.content}</p>
                    <p className="text-[11px] text-[var(--text-muted)] mt-1">
                      {n.author} ({n.authorRole}) · {formatTimestamp(n.createdAt)}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        {/* Right: 360 Linked Deals & Tasks */}
        <div className="lg:col-span-5 space-y-5">
          <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
            <h2 className="font-display text-base font-semibold mb-3">
              Linked Deals ({linkedDeals.length})
            </h2>
            {linkedDeals.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)]">No deals associated yet.</p>
            ) : (
              <ul className="divide-y divide-[var(--border-hairline)]">
                {linkedDeals.map((d) => (
                  <li key={d.id} className="py-3 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <Link
                        to={`/deals/${d.id}`}
                        className="text-sm font-semibold text-[var(--text-primary)] hover:text-[var(--accent-primary)] truncate block"
                      >
                        {d.title}
                      </Link>
                      <p className="text-xs text-[var(--text-muted)] mt-0.5">
                        {d.stage} · Target {formatShortDate(d.expectedCloseDate)}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-mono-tabular text-sm font-semibold">
                        {formatCurrency(d.value)}
                      </p>
                      <StatusBadge status={d.status} compact className="mt-1" />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
            <h2 className="font-display text-base font-semibold mb-3">
              Linked Follow-Ups ({linkedTasks.length})
            </h2>
            {linkedTasks.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)]">No tasks assigned to this contact.</p>
            ) : (
              <ul className="divide-y divide-[var(--border-hairline)] text-xs">
                {linkedTasks.map((t) => (
                  <li key={t.id} className="py-2.5 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-medium text-[var(--text-primary)] truncate">{t.title}</p>
                      <p className="font-mono-tabular text-[11px] text-[var(--text-muted)] mt-0.5">
                        Due {formatShortDate(t.dueDate)}
                      </p>
                    </div>
                    <StatusBadge status={t.status} compact />
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
