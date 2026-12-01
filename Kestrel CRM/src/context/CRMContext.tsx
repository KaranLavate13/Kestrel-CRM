import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { createEmptyWorkspace, createSeedData, STAGE_PROBABILITIES } from '../data/seedData';
import type {
  AuditLogEntry,
  CRMDataSnapshot,
  Company,
  Contact,
  Deal,
  DealStage,
  EntityType,
  NoteEntry,
  PriorityType,
  Quote,
  StatusType,
  Task,
  ThemeMode,
  TrashItem,
  UserRole,
} from '../types/crm';
import {
  addDaysToDateString,
  calculateQuoteTotals,
  computeEffectiveStatus,
  normalizeDomain,
} from '../utils/formatters';
import {
  clearWorkspaceStorage,
  loadFromIndexedDB,
  loadFromLocalStorage,
  saveWorkspaceSnapshot,
} from '../utils/storage';

const THEME_KEY = 'kestrel_crm_theme';
const ROLE_KEY = 'kestrel_crm_role';

export interface ToastNotice {
  id: string;
  message: string;
  tone?: 'info' | 'success' | 'warning';
  undoAuditId?: string;
}

interface CRMContextValue {
  // Core Collections
  companies: Company[];
  contacts: Contact[];
  deals: Deal[];
  tasks: Task[];
  quotes: Quote[];
  auditLogs: AuditLogEntry[];
  trash: TrashItem[];

  // Workspace Settings
  theme: ThemeMode;
  toggleTheme: () => void;
  setTheme: (mode: ThemeMode) => void;
  role: UserRole;
  setRole: (role: UserRole) => void;
  activeRepName: string;
  storageStatus: 'localStorage + IndexedDB' | 'IndexedDB Fallback';

  // Global Quick Create & Toast
  quickCreateOpen: boolean;
  quickCreateDefaultTab: 'deal' | 'contact' | 'company' | 'task';
  openQuickCreate: (tab?: 'deal' | 'contact' | 'company' | 'task') => void;
  closeQuickCreate: () => void;
  toast: ToastNotice | null;
  dismissToast: () => void;
  showToast: (message: string, tone?: ToastNotice['tone'], undoAuditId?: string) => void;

  // Duplicate Detection
  findDuplicateEmail: (email: string, excludeId?: string) => Contact | undefined;
  findDuplicateDomain: (domain: string, excludeId?: string) => Company | undefined;
  duplicateEmailsCount: number;
  duplicateDomainsCount: number;

  // CRUD + Audit Actions
  addCompany: (input: Omit<Company, 'id' | 'createdAt' | 'updatedAt'>) => Company;
  updateCompany: (id: string, patch: Partial<Company>) => void;

  addContact: (input: Omit<Contact, 'id' | 'notes' | 'createdAt' | 'updatedAt'>) => Contact;
  updateContact: (id: string, patch: Partial<Contact>) => void;
  addContactNote: (contactId: string, content: string) => void;

  addDeal: (input: Omit<Deal, 'id' | 'notes' | 'createdAt' | 'updatedAt' | 'lastActivityAt'>) => Deal;
  updateDeal: (id: string, patch: Partial<Deal>) => void;
  moveDealStage: (id: string, nextStage: DealStage) => void;
  addDealNote: (dealId: string, content: string) => void;

  addTask: (input: Omit<Task, 'id' | 'createdAt' | 'updatedAt'>) => Task;
  updateTask: (id: string, patch: Partial<Task>) => void;
  toggleTaskDone: (id: string) => void;
  rescheduleTask: (id: string, addDays: number) => void;

  addQuote: (input: Omit<Quote, 'id' | 'quoteNumber' | 'createdAt' | 'updatedAt'>) => Quote;
  updateQuote: (id: string, patch: Partial<Quote>) => void;
  acceptAndSyncQuote: (quoteId: string) => void;

  // Soft-Delete & Recovery
  softDeleteEntity: (entityType: EntityType, entityId: string) => void;
  restoreTrashItem: (trashId: string) => void;
  permanentlyDeleteTrashItem: (trashId: string) => void;
  emptyTrash: () => void;

  // Audit Rollback
  rollbackAuditEntry: (auditId: string) => boolean;

  // Backup, CSV Import & Reset
  getSnapshot: () => CRMDataSnapshot;
  importSnapshot: (snapshot: CRMDataSnapshot) => void;
  bulkImportContacts: (
    rows: Array<{
      firstName: string;
      lastName: string;
      email: string;
      phone?: string;
      title?: string;
      companyName?: string;
      owner?: string;
      priority?: PriorityType;
      status?: StatusType;
    }>,
    skipDuplicates: boolean
  ) => { imported: number; skipped: number };
  bulkImportDeals: (
    rows: Array<{
      title: string;
      value: number;
      stage?: DealStage;
      expectedCloseDate?: string;
      owner?: string;
      priority?: PriorityType;
      status?: StatusType;
      companyName?: string;
    }>
  ) => { imported: number };
  clearWorkspaceData: () => void;
  loadDemoDataIntoWorkspace: () => void;
}

const CRMContext = createContext<CRMContextValue | undefined>(undefined);

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function normalizeSnapshotStatuses(snap: CRMDataSnapshot): CRMDataSnapshot {
  return {
    ...snap,
    deals: snap.deals.map((d) => ({
      ...d,
      status: computeEffectiveStatus(
        d.status,
        d.expectedCloseDate,
        d.stage === 'Closed Won' || d.stage === 'Closed Lost'
      ),
    })),
    tasks: snap.tasks.map((t) => ({
      ...t,
      status: computeEffectiveStatus(t.status, t.dueDate, t.status === 'Done'),
    })),
  };
}

function getActorName(role: UserRole): string {
  if (role === 'Admin') return 'Admin';
  if (role === 'Sales Manager') return 'Sales Manager';
  return 'Sales Rep';
}

export function CRMProvider({ children }: { children: React.ReactNode }) {
  const [workspace, setWorkspace] = useState<CRMDataSnapshot>(() => {
    const saved = loadFromLocalStorage();
    return normalizeSnapshotStatuses(saved ?? createEmptyWorkspace());
  });

  const [storageStatus, setStorageStatus] = useState<
    'localStorage + IndexedDB' | 'IndexedDB Fallback'
  >('localStorage + IndexedDB');

  const [theme, setThemeState] = useState<ThemeMode>(() => {
    try {
      const saved = window.localStorage.getItem(THEME_KEY);
      if (saved === 'dark' || saved === 'light') return saved;
    } catch {
      // ignore
    }
    return 'light';
  });

  const [role, setRoleState] = useState<UserRole>(() => {
    try {
      const saved = window.localStorage.getItem(ROLE_KEY);
      if (saved === 'Admin' || saved === 'Sales Manager' || saved === 'Sales Rep') return saved;
    } catch {
      // ignore
    }
    return 'Admin';
  });

  const [quickCreateOpen, setQuickCreateOpen] = useState(false);
  const [quickCreateDefaultTab, setQuickCreateDefaultTab] = useState<
    'deal' | 'contact' | 'company' | 'task'
  >('deal');
  const [toast, setToast] = useState<ToastNotice | null>(null);

  const activeRepName = 'Sales Rep';

  // Hydrate from IndexedDB fallback if localStorage was empty
  useEffect(() => {
    if (!loadFromLocalStorage()) {
      void loadFromIndexedDB().then((idbSnap) => {
        if (idbSnap && Array.isArray(idbSnap.deals)) {
          setWorkspace(normalizeSnapshotStatuses(idbSnap));
          setStorageStatus('IndexedDB Fallback');
        }
      });
    }
  }, []);

  // Auto-persist workspace to localStorage + IndexedDB mirror
  useEffect(() => {
    const res = saveWorkspaceSnapshot({
      ...workspace,
      exportedAt: new Date().toISOString(),
    });
    if (!res.localStorageSaved) {
      setStorageStatus('IndexedDB Fallback');
    }
  }, [workspace]);

  // Sync dark mode class on <html>
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    try {
      window.localStorage.setItem(THEME_KEY, theme);
    } catch {
      // ignore
    }
  }, [theme]);

  // Persist role
  useEffect(() => {
    try {
      window.localStorage.setItem(ROLE_KEY, role);
    } catch {
      // ignore
    }
  }, [role]);

  // Auto-dismiss toast
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 5500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const showToast = useCallback(
    (message: string, tone: ToastNotice['tone'] = 'info', undoAuditId?: string) => {
      setToast({ id: makeId('toast'), message, tone, undoAuditId });
    },
    []
  );

  const dismissToast = useCallback(() => setToast(null), []);

  const toggleTheme = useCallback(() => {
    setThemeState((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const setTheme = useCallback((mode: ThemeMode) => {
    setThemeState(mode);
  }, []);

  const setRole = useCallback(
    (nextRole: UserRole) => {
      setRoleState(nextRole);
      showToast(`Switched active role to ${nextRole}`, 'info');
    },
    [showToast]
  );

  const openQuickCreate = useCallback(
    (tab: 'deal' | 'contact' | 'company' | 'task' = 'deal') => {
      setQuickCreateDefaultTab(tab);
      setQuickCreateOpen(true);
    },
    []
  );

  const closeQuickCreate = useCallback(() => setQuickCreateOpen(false), []);

  const makeAuditEntry = useCallback(
    (
      entityType: EntityType,
      entityId: string,
      entityName: string,
      action: AuditLogEntry['action'],
      field?: string,
      previousValue?: unknown,
      newValue?: unknown
    ): AuditLogEntry => ({
      id: makeId('aud'),
      entityType,
      entityId,
      entityName,
      action,
      field,
      previousValue,
      newValue,
      actorRole: role,
      actorName: getActorName(role),
      timestamp: new Date().toISOString(),
    }),
    [role]
  );

  // Duplicate Detection
  const findDuplicateEmail = useCallback(
    (email: string, excludeId?: string) => {
      const normalized = email.trim().toLowerCase();
      if (!normalized) return undefined;
      return workspace.contacts.find(
        (c) => c.id !== excludeId && c.email.trim().toLowerCase() === normalized
      );
    },
    [workspace.contacts]
  );

  const findDuplicateDomain = useCallback(
    (domain: string, excludeId?: string) => {
      const normalized = normalizeDomain(domain);
      if (!normalized) return undefined;
      return workspace.companies.find(
        (c) => c.id !== excludeId && normalizeDomain(c.domain) === normalized
      );
    },
    [workspace.companies]
  );

  const { duplicateEmailsCount, duplicateDomainsCount } = useMemo(() => {
    const emailCounts = new Map<string, number>();
    workspace.contacts.forEach((c) => {
      const e = c.email.trim().toLowerCase();
      if (e) emailCounts.set(e, (emailCounts.get(e) ?? 0) + 1);
    });
    const domainCounts = new Map<string, number>();
    workspace.companies.forEach((c) => {
      const d = normalizeDomain(c.domain);
      if (d) domainCounts.set(d, (domainCounts.get(d) ?? 0) + 1);
    });
    let dupEmails = 0;
    emailCounts.forEach((count) => {
      if (count > 1) dupEmails += count - 1;
    });
    let dupDomains = 0;
    domainCounts.forEach((count) => {
      if (count > 1) dupDomains += count - 1;
    });
    return { duplicateEmailsCount: dupEmails, duplicateDomainsCount: dupDomains };
  }, [workspace.contacts, workspace.companies]);

  // COMPANIES
  const addCompany = useCallback(
    (input: Omit<Company, 'id' | 'createdAt' | 'updatedAt'>): Company => {
      const now = new Date().toISOString();
      const company: Company = {
        ...input,
        domain: normalizeDomain(input.domain),
        id: makeId('comp'),
        createdAt: now,
        updatedAt: now,
      };
      const audit = makeAuditEntry('company', company.id, company.name, 'create');
      setWorkspace((prev) => ({
        ...prev,
        companies: [company, ...prev.companies],
        auditLogs: [audit, ...prev.auditLogs],
      }));
      showToast(`Added company ${company.name}`, 'success');
      return company;
    },
    [makeAuditEntry, showToast]
  );

  const updateCompany = useCallback(
    (id: string, patch: Partial<Company>) => {
      const now = new Date().toISOString();
      let lastAuditId: string | undefined;
      setWorkspace((prev) => {
        const existing = prev.companies.find((c) => c.id === id);
        if (!existing) return prev;
        const normalizedPatch =
          patch.domain !== undefined ? { ...patch, domain: normalizeDomain(patch.domain) } : patch;
        const updated: Company = { ...existing, ...normalizedPatch, updatedAt: now };
        const entries: AuditLogEntry[] = [];
        (Object.keys(normalizedPatch) as Array<keyof Company>).forEach((key) => {
          if (key === 'updatedAt' || key === 'createdAt' || key === 'id') return;
          if (existing[key] !== updated[key]) {
            const entry = makeAuditEntry(
              'company',
              id,
              updated.name,
              'update',
              String(key),
              existing[key],
              updated[key]
            );
            lastAuditId = entry.id;
            entries.push(entry);
          }
        });
        if (entries.length === 0) return prev;
        return {
          ...prev,
          companies: prev.companies.map((c) => (c.id === id ? updated : c)),
          auditLogs: [...entries, ...prev.auditLogs],
        };
      });
      if (lastAuditId) {
        showToast('Company updated', 'success', lastAuditId);
      }
    },
    [makeAuditEntry, showToast]
  );

  // CONTACTS
  const addContact = useCallback(
    (input: Omit<Contact, 'id' | 'notes' | 'createdAt' | 'updatedAt'>): Contact => {
      const now = new Date().toISOString();
      const contact: Contact = {
        ...input,
        email: input.email.trim().toLowerCase(),
        id: makeId('cont'),
        notes: [],
        createdAt: now,
        updatedAt: now,
      };
      const fullName = `${contact.firstName} ${contact.lastName}`.trim();
      const audit = makeAuditEntry('contact', contact.id, fullName, 'create');
      setWorkspace((prev) => ({
        ...prev,
        contacts: [contact, ...prev.contacts],
        auditLogs: [audit, ...prev.auditLogs],
      }));
      showToast(`Created contact ${fullName}`, 'success');
      return contact;
    },
    [makeAuditEntry, showToast]
  );

  const updateContact = useCallback(
    (id: string, patch: Partial<Contact>) => {
      const now = new Date().toISOString();
      let lastAuditId: string | undefined;
      setWorkspace((prev) => {
        const existing = prev.contacts.find((c) => c.id === id);
        if (!existing) return prev;
        const normalizedPatch =
          patch.email !== undefined ? { ...patch, email: patch.email.trim().toLowerCase() } : patch;
        const updated: Contact = { ...existing, ...normalizedPatch, updatedAt: now };
        const fullName = `${updated.firstName} ${updated.lastName}`.trim();
        const entries: AuditLogEntry[] = [];
        (Object.keys(normalizedPatch) as Array<keyof Contact>).forEach((key) => {
          if (key === 'updatedAt' || key === 'createdAt' || key === 'id' || key === 'notes') return;
          if (existing[key] !== updated[key]) {
            const entry = makeAuditEntry(
              'contact',
              id,
              fullName,
              'update',
              String(key),
              existing[key],
              updated[key]
            );
            lastAuditId = entry.id;
            entries.push(entry);
          }
        });
        if (entries.length === 0) return prev;
        return {
          ...prev,
          contacts: prev.contacts.map((c) => (c.id === id ? updated : c)),
          auditLogs: [...entries, ...prev.auditLogs],
        };
      });
      if (lastAuditId) {
        showToast('Contact updated', 'success', lastAuditId);
      }
    },
    [makeAuditEntry, showToast]
  );

  const addContactNote = useCallback(
    (contactId: string, content: string) => {
      const trimmed = content.trim();
      if (!trimmed) return;
      const now = new Date().toISOString();
      const note: NoteEntry = {
        id: makeId('note'),
        content: trimmed,
        author: getActorName(role),
        authorRole: role,
        createdAt: now,
      };
      setWorkspace((prev) => {
        const contact = prev.contacts.find((c) => c.id === contactId);
        if (!contact) return prev;
        const fullName = `${contact.firstName} ${contact.lastName}`.trim();
        const audit = makeAuditEntry('contact', contactId, fullName, 'update', 'note', null, trimmed);
        return {
          ...prev,
          contacts: prev.contacts.map((c) =>
            c.id === contactId
              ? { ...c, notes: [note, ...c.notes], lastContactedAt: now, updatedAt: now }
              : c
          ),
          auditLogs: [audit, ...prev.auditLogs],
        };
      });
      showToast('Added timeline note', 'success');
    },
    [makeAuditEntry, role, showToast]
  );

  // DEALS
  const addDeal = useCallback(
    (input: Omit<Deal, 'id' | 'notes' | 'createdAt' | 'updatedAt' | 'lastActivityAt'>): Deal => {
      const now = new Date().toISOString();
      const isClosed = input.stage === 'Closed Won' || input.stage === 'Closed Lost';
      const deal: Deal = {
        ...input,
        status: computeEffectiveStatus(input.status, input.expectedCloseDate, isClosed),
        id: makeId('deal'),
        notes: [],
        lastActivityAt: now,
        createdAt: now,
        updatedAt: now,
      };
      const audit = makeAuditEntry('deal', deal.id, deal.title, 'create');
      setWorkspace((prev) => ({
        ...prev,
        deals: [deal, ...prev.deals],
        auditLogs: [audit, ...prev.auditLogs],
      }));
      showToast(`Created deal "${deal.title}"`, 'success');
      return deal;
    },
    [makeAuditEntry, showToast]
  );

  const updateDeal = useCallback(
    (id: string, patch: Partial<Deal>) => {
      const now = new Date().toISOString();
      let lastAuditId: string | undefined;
      setWorkspace((prev) => {
        const existing = prev.deals.find((d) => d.id === id);
        if (!existing) return prev;
        const nextStage = patch.stage ?? existing.stage;
        const nextClose = patch.expectedCloseDate ?? existing.expectedCloseDate;
        const isClosed = nextStage === 'Closed Won' || nextStage === 'Closed Lost';
        const rawStatus = patch.status ?? existing.status;
        const effectiveStatus = computeEffectiveStatus(rawStatus, nextClose, isClosed);
        const updated: Deal = {
          ...existing,
          ...patch,
          status: effectiveStatus,
          lastActivityAt: now,
          updatedAt: now,
        };
        const entries: AuditLogEntry[] = [];
        (Object.keys(patch) as Array<keyof Deal>).forEach((key) => {
          if (
            key === 'updatedAt' ||
            key === 'createdAt' ||
            key === 'lastActivityAt' ||
            key === 'id' ||
            key === 'notes'
          ) {
            return;
          }
          if (existing[key] !== updated[key]) {
            const entry = makeAuditEntry(
              'deal',
              id,
              updated.title,
              'update',
              String(key),
              existing[key],
              updated[key]
            );
            lastAuditId = entry.id;
            entries.push(entry);
          }
        });
        if (entries.length === 0) return prev;
        return {
          ...prev,
          deals: prev.deals.map((d) => (d.id === id ? updated : d)),
          auditLogs: [...entries, ...prev.auditLogs],
        };
      });
      if (lastAuditId) {
        showToast('Deal updated', 'success', lastAuditId);
      }
    },
    [makeAuditEntry, showToast]
  );

  const moveDealStage = useCallback(
    (id: string, nextStage: DealStage) => {
      const probability = STAGE_PROBABILITIES[nextStage];
      const nextStatus: StatusType | undefined =
        nextStage === 'Closed Won' || nextStage === 'Closed Lost' ? 'Done' : undefined;
      updateDeal(id, {
        stage: nextStage,
        probability,
        ...(nextStatus ? { status: nextStatus } : {}),
      });
    },
    [updateDeal]
  );

  const addDealNote = useCallback(
    (dealId: string, content: string) => {
      const trimmed = content.trim();
      if (!trimmed) return;
      const now = new Date().toISOString();
      const note: NoteEntry = {
        id: makeId('dnote'),
        content: trimmed,
        author: getActorName(role),
        authorRole: role,
        createdAt: now,
      };
      setWorkspace((prev) => {
        const deal = prev.deals.find((d) => d.id === dealId);
        if (!deal) return prev;
        const audit = makeAuditEntry('deal', dealId, deal.title, 'update', 'note', null, trimmed);
        return {
          ...prev,
          deals: prev.deals.map((d) =>
            d.id === dealId
              ? { ...d, notes: [note, ...d.notes], lastActivityAt: now, updatedAt: now }
              : d
          ),
          auditLogs: [audit, ...prev.auditLogs],
        };
      });
      showToast('Added deal note', 'success');
    },
    [makeAuditEntry, role, showToast]
  );

  // TASKS
  const addTask = useCallback(
    (input: Omit<Task, 'id' | 'createdAt' | 'updatedAt'>): Task => {
      const now = new Date().toISOString();
      const task: Task = {
        ...input,
        status: computeEffectiveStatus(input.status, input.dueDate, input.status === 'Done'),
        id: makeId('task'),
        createdAt: now,
        updatedAt: now,
      };
      const audit = makeAuditEntry('task', task.id, task.title, 'create');
      setWorkspace((prev) => ({
        ...prev,
        tasks: [task, ...prev.tasks],
        auditLogs: [audit, ...prev.auditLogs],
      }));
      showToast(`Created task "${task.title}"`, 'success');
      return task;
    },
    [makeAuditEntry, showToast]
  );

  const updateTask = useCallback(
    (id: string, patch: Partial<Task>) => {
      const now = new Date().toISOString();
      let lastAuditId: string | undefined;
      setWorkspace((prev) => {
        const existing = prev.tasks.find((t) => t.id === id);
        if (!existing) return prev;
        const nextDue = patch.dueDate ?? existing.dueDate;
        const rawStatus = patch.status ?? existing.status;
        const effectiveStatus = computeEffectiveStatus(rawStatus, nextDue, rawStatus === 'Done');
        const updated: Task = {
          ...existing,
          ...patch,
          status: effectiveStatus,
          completedAt: effectiveStatus === 'Done' ? existing.completedAt ?? now : undefined,
          updatedAt: now,
        };
        const entries: AuditLogEntry[] = [];
        (Object.keys(patch) as Array<keyof Task>).forEach((key) => {
          if (key === 'updatedAt' || key === 'createdAt' || key === 'id' || key === 'completedAt') {
            return;
          }
          if (existing[key] !== updated[key]) {
            const entry = makeAuditEntry(
              'task',
              id,
              updated.title,
              'update',
              String(key),
              existing[key],
              updated[key]
            );
            lastAuditId = entry.id;
            entries.push(entry);
          }
        });
        if (entries.length === 0) return prev;
        return {
          ...prev,
          tasks: prev.tasks.map((t) => (t.id === id ? updated : t)),
          auditLogs: [...entries, ...prev.auditLogs],
        };
      });
      if (lastAuditId) {
        showToast('Task updated', 'success', lastAuditId);
      }
    },
    [makeAuditEntry, showToast]
  );

  const toggleTaskDone = useCallback(
    (id: string) => {
      const existing = workspace.tasks.find((t) => t.id === id);
      if (!existing) return;
      const nextStatus: StatusType =
        existing.status === 'Done'
          ? computeEffectiveStatus('On Time', existing.dueDate, false)
          : 'Done';
      updateTask(id, { status: nextStatus });
    },
    [workspace.tasks, updateTask]
  );

  const rescheduleTask = useCallback(
    (id: string, addDays: number) => {
      const existing = workspace.tasks.find((t) => t.id === id);
      if (!existing) return;
      const today = new Date().toISOString().slice(0, 10);
      const baseDate = existing.dueDate < today ? today : existing.dueDate;
      const nextDueDate = addDaysToDateString(baseDate, addDays);
      updateTask(id, {
        dueDate: nextDueDate,
        status: existing.status === 'Done' ? 'Done' : 'On Time',
      });
    },
    [workspace.tasks, updateTask]
  );

  // QUOTES
  const addQuote = useCallback(
    (input: Omit<Quote, 'id' | 'quoteNumber' | 'createdAt' | 'updatedAt'>): Quote => {
      const now = new Date().toISOString();
      const seq = workspace.quotes.length + 105;
      const quote: Quote = {
        ...input,
        id: makeId('quote'),
        quoteNumber: `Q-${new Date().getFullYear()}-${seq}`,
        createdAt: now,
        updatedAt: now,
      };
      const auditEntries: AuditLogEntry[] = [
        makeAuditEntry('quote', quote.id, quote.quoteNumber, 'create'),
      ];

      setWorkspace((prev) => {
        let nextDeals = prev.deals;
        if (quote.status === 'Done' && quote.dealId) {
          const totals = calculateQuoteTotals(quote);
          const rounded = Math.round(totals.grandTotal);
          const targetDeal = prev.deals.find((d) => d.id === quote.dealId);
          if (targetDeal && targetDeal.value !== rounded) {
            quote.syncedToDealAt = now;
            auditEntries.unshift(
              makeAuditEntry(
                'deal',
                targetDeal.id,
                targetDeal.title,
                'sync',
                'value',
                targetDeal.value,
                rounded
              )
            );
            nextDeals = prev.deals.map((d) =>
              d.id === targetDeal.id
                ? { ...d, value: rounded, lastActivityAt: now, updatedAt: now }
                : d
            );
          }
        }
        return {
          ...prev,
          quotes: [quote, ...prev.quotes],
          deals: nextDeals,
          auditLogs: [...auditEntries, ...prev.auditLogs],
        };
      });

      showToast(`Created quote ${quote.quoteNumber}`, 'success');
      return quote;
    },
    [makeAuditEntry, showToast, workspace.quotes.length]
  );

  const updateQuote = useCallback(
    (id: string, patch: Partial<Quote>) => {
      const now = new Date().toISOString();
      let lastAuditId: string | undefined;
      let syncedDealMessage = '';

      setWorkspace((prev) => {
        const existing = prev.quotes.find((q) => q.id === id);
        if (!existing) return prev;
        const updated: Quote = { ...existing, ...patch, updatedAt: now };
        const entries: AuditLogEntry[] = [];

        (Object.keys(patch) as Array<keyof Quote>).forEach((key) => {
          if (key === 'updatedAt' || key === 'createdAt' || key === 'id' || key === 'lineItems') {
            return;
          }
          if (existing[key] !== updated[key]) {
            const entry = makeAuditEntry(
              'quote',
              id,
              updated.quoteNumber,
              'update',
              String(key),
              existing[key],
              updated[key]
            );
            lastAuditId = entry.id;
            entries.push(entry);
          }
        });

        if (patch.lineItems) {
          const oldTotal = Math.round(calculateQuoteTotals(existing).grandTotal);
          const newTotal = Math.round(calculateQuoteTotals(updated).grandTotal);
          if (oldTotal !== newTotal) {
            const entry = makeAuditEntry(
              'quote',
              id,
              updated.quoteNumber,
              'update',
              'grandTotal',
              oldTotal,
              newTotal
            );
            lastAuditId = entry.id;
            entries.push(entry);
          }
        }

        let nextDeals = prev.deals;
        if (updated.status === 'Done' && updated.dealId) {
          const newDealValue = Math.round(calculateQuoteTotals(updated).grandTotal);
          const targetDeal = prev.deals.find((d) => d.id === updated.dealId);
          if (targetDeal && targetDeal.value !== newDealValue) {
            updated.syncedToDealAt = now;
            const syncAudit = makeAuditEntry(
              'deal',
              targetDeal.id,
              targetDeal.title,
              'sync',
              'value',
              targetDeal.value,
              newDealValue
            );
            lastAuditId = syncAudit.id;
            entries.unshift(syncAudit);
            nextDeals = prev.deals.map((d) =>
              d.id === targetDeal.id
                ? { ...d, value: newDealValue, lastActivityAt: now, updatedAt: now }
                : d
            );
            syncedDealMessage = ` & synced $${newDealValue.toLocaleString()} to "${targetDeal.title}"`;
          }
        }

        return {
          ...prev,
          quotes: prev.quotes.map((q) => (q.id === id ? updated : q)),
          deals: nextDeals,
          auditLogs: [...entries, ...prev.auditLogs],
        };
      });

      showToast(`Quote updated${syncedDealMessage}`, 'success', lastAuditId);
    },
    [makeAuditEntry, showToast]
  );

  const acceptAndSyncQuote = useCallback(
    (quoteId: string) => {
      updateQuote(quoteId, { status: 'Done' });
    },
    [updateQuote]
  );

  // SOFT-DELETE & RECOVERY
  const softDeleteEntity = useCallback(
    (entityType: EntityType, entityId: string) => {
      const now = new Date().toISOString();
      setWorkspace((prev) => {
        let deletedRecord: Contact | Company | Deal | Task | Quote | undefined;
        let entityName = '';

        const next = { ...prev };

        if (entityType === 'deal') {
          deletedRecord = prev.deals.find((d) => d.id === entityId);
          if (deletedRecord) {
            entityName = deletedRecord.title;
            next.deals = prev.deals.filter((d) => d.id !== entityId);
          }
        } else if (entityType === 'contact') {
          deletedRecord = prev.contacts.find((c) => c.id === entityId);
          if (deletedRecord) {
            entityName = `${deletedRecord.firstName} ${deletedRecord.lastName}`.trim();
            next.contacts = prev.contacts.filter((c) => c.id !== entityId);
          }
        } else if (entityType === 'company') {
          deletedRecord = prev.companies.find((c) => c.id === entityId);
          if (deletedRecord) {
            entityName = deletedRecord.name;
            next.companies = prev.companies.filter((c) => c.id !== entityId);
          }
        } else if (entityType === 'task') {
          deletedRecord = prev.tasks.find((t) => t.id === entityId);
          if (deletedRecord) {
            entityName = deletedRecord.title;
            next.tasks = prev.tasks.filter((t) => t.id !== entityId);
          }
        } else if (entityType === 'quote') {
          deletedRecord = prev.quotes.find((q) => q.id === entityId);
          if (deletedRecord) {
            entityName = deletedRecord.quoteNumber;
            next.quotes = prev.quotes.filter((q) => q.id !== entityId);
          }
        }

        if (!deletedRecord) return prev;

        const trashItem: TrashItem = {
          id: makeId('trash'),
          entityType,
          entityId,
          entityName,
          data: deletedRecord,
          deletedBy: role,
          deletedAt: now,
        };

        const audit = makeAuditEntry(entityType, entityId, entityName, 'delete');

        return {
          ...next,
          trash: [trashItem, ...prev.trash],
          auditLogs: [audit, ...prev.auditLogs],
        };
      });
      showToast('Moved item to Trash Bin (recoverable anytime)', 'warning');
    },
    [makeAuditEntry, role, showToast]
  );

  const restoreTrashItem = useCallback(
    (trashId: string) => {
      setWorkspace((prev) => {
        const item = prev.trash.find((t) => t.id === trashId);
        if (!item) return prev;
        const next = {
          ...prev,
          trash: prev.trash.filter((t) => t.id !== trashId),
        };
        if (item.entityType === 'deal') {
          next.deals = [item.data as Deal, ...prev.deals];
        } else if (item.entityType === 'contact') {
          next.contacts = [item.data as Contact, ...prev.contacts];
        } else if (item.entityType === 'company') {
          next.companies = [item.data as Company, ...prev.companies];
        } else if (item.entityType === 'task') {
          next.tasks = [item.data as Task, ...prev.tasks];
        } else if (item.entityType === 'quote') {
          next.quotes = [item.data as Quote, ...prev.quotes];
        }

        const audit = makeAuditEntry(
          item.entityType,
          item.entityId,
          item.entityName,
          'restore'
        );
        next.auditLogs = [audit, ...prev.auditLogs];
        return normalizeSnapshotStatuses(next);
      });
      showToast('Restored item from Trash Bin', 'success');
    },
    [makeAuditEntry, showToast]
  );

  const permanentlyDeleteTrashItem = useCallback(
    (trashId: string) => {
      if (role !== 'Admin') {
        showToast('Only Admins can permanently purge trash records', 'warning');
        return;
      }
      setWorkspace((prev) => ({
        ...prev,
        trash: prev.trash.filter((t) => t.id !== trashId),
      }));
      showToast('Permanently removed record from Trash', 'info');
    },
    [role, showToast]
  );

  const emptyTrash = useCallback(() => {
    if (role !== 'Admin') {
      showToast('Only Admins can empty the Trash Bin', 'warning');
      return;
    }
    setWorkspace((prev) => ({ ...prev, trash: [] }));
    showToast('Trash Bin emptied', 'info');
  }, [role, showToast]);

  // 1-CLICK FIELD-LEVEL AUDIT ROLLBACK
  const rollbackAuditEntry = useCallback(
    (auditId: string): boolean => {
      let succeeded = false;
      const now = new Date().toISOString();

      setWorkspace((prev) => {
        const entry = prev.auditLogs.find((a) => a.id === auditId);
        if (!entry || !entry.field || entry.reverted) return prev;
        if (entry.action !== 'update' && entry.action !== 'sync') return prev;
        if (entry.field === 'note' || entry.field === 'grandTotal') return prev;

        const field = entry.field;
        const revertTo = entry.previousValue;
        let currentVal: unknown;
        const next = { ...prev };

        if (entry.entityType === 'deal') {
          const target = prev.deals.find((d) => d.id === entry.entityId);
          if (!target) return prev;
          currentVal = (target as unknown as Record<string, unknown>)[field];
          const updated = {
            ...target,
            [field]: revertTo,
            updatedAt: now,
          } as Deal;
          next.deals = prev.deals.map((d) => (d.id === entry.entityId ? updated : d));
          succeeded = true;
        } else if (entry.entityType === 'contact') {
          const target = prev.contacts.find((c) => c.id === entry.entityId);
          if (!target) return prev;
          currentVal = (target as unknown as Record<string, unknown>)[field];
          const updated = {
            ...target,
            [field]: revertTo,
            updatedAt: now,
          } as Contact;
          next.contacts = prev.contacts.map((c) => (c.id === entry.entityId ? updated : c));
          succeeded = true;
        } else if (entry.entityType === 'company') {
          const target = prev.companies.find((c) => c.id === entry.entityId);
          if (!target) return prev;
          currentVal = (target as unknown as Record<string, unknown>)[field];
          const updated = {
            ...target,
            [field]: revertTo,
            updatedAt: now,
          } as Company;
          next.companies = prev.companies.map((c) => (c.id === entry.entityId ? updated : c));
          succeeded = true;
        } else if (entry.entityType === 'task') {
          const target = prev.tasks.find((t) => t.id === entry.entityId);
          if (!target) return prev;
          currentVal = (target as unknown as Record<string, unknown>)[field];
          const updated = {
            ...target,
            [field]: revertTo,
            updatedAt: now,
          } as Task;
          next.tasks = prev.tasks.map((t) => (t.id === entry.entityId ? updated : t));
          succeeded = true;
        } else if (entry.entityType === 'quote') {
          const target = prev.quotes.find((q) => q.id === entry.entityId);
          if (!target) return prev;
          currentVal = (target as unknown as Record<string, unknown>)[field];
          const updated = {
            ...target,
            [field]: revertTo,
            updatedAt: now,
          } as Quote;
          next.quotes = prev.quotes.map((q) => (q.id === entry.entityId ? updated : q));
          succeeded = true;
        }

        if (!succeeded) return prev;

        const rollbackLog = makeAuditEntry(
          entry.entityType,
          entry.entityId,
          entry.entityName,
          'rollback',
          field,
          currentVal,
          revertTo
        );

        next.auditLogs = [
          rollbackLog,
          ...prev.auditLogs.map((a) => (a.id === auditId ? { ...a, reverted: true } : a)),
        ];

        return normalizeSnapshotStatuses(next);
      });

      if (succeeded) {
        showToast('Rolled back field change successfully', 'success');
      } else {
        showToast('Unable to roll back — record may be in Trash or already reverted', 'warning');
      }
      return succeeded;
    },
    [makeAuditEntry, showToast]
  );

  // SNAPSHOT & CSV IMPORT / EXPORT
  const getSnapshot = useCallback(
    (): CRMDataSnapshot => ({
      ...workspace,
      exportedAt: new Date().toISOString(),
    }),
    [workspace]
  );

  const importSnapshot = useCallback(
    (snapshot: CRMDataSnapshot) => {
      setWorkspace(normalizeSnapshotStatuses(snapshot));
      showToast('Imported JSON workspace snapshot', 'success');
    },
    [showToast]
  );

  const bulkImportContacts = useCallback(
    (
      rows: Array<{
        firstName: string;
        lastName: string;
        email: string;
        phone?: string;
        title?: string;
        companyName?: string;
        owner?: string;
        priority?: PriorityType;
        status?: StatusType;
      }>,
      skipDuplicates: boolean
    ) => {
      const now = new Date().toISOString();
      let imported = 0;
      let skipped = 0;

      setWorkspace((prev) => {
        const existingEmails = new Set(prev.contacts.map((c) => c.email.trim().toLowerCase()));
        const nextCompanies = [...prev.companies];
        const newContacts: Contact[] = [];
        const newAudits: AuditLogEntry[] = [];

        for (const row of rows) {
          const email = (row.email || '').trim().toLowerCase();
          if (!email || !row.firstName) {
            skipped++;
            continue;
          }
          if (skipDuplicates && existingEmails.has(email)) {
            skipped++;
            continue;
          }
          existingEmails.add(email);

          let companyId = nextCompanies[0]?.id ?? '';
          if (row.companyName) {
            const matched = nextCompanies.find(
              (c) => c.name.toLowerCase() === row.companyName!.trim().toLowerCase()
            );
            if (matched) {
              companyId = matched.id;
            } else {
              const emailDomain = email.split('@')[1] || 'example.com';
              const createdCompany: Company = {
                id: makeId('comp'),
                name: row.companyName.trim(),
                domain: normalizeDomain(emailDomain),
                industry: 'B2B Services',
                size: '50-200 employees',
                annualRevenue: 10000000,
                location: 'Remote',
                status: 'On Time',
                priority: 'Average',
                createdAt: now,
                updatedAt: now,
              };
              nextCompanies.unshift(createdCompany);
              companyId = createdCompany.id;
            }
          }

          const contact: Contact = {
            id: makeId('cont'),
            firstName: row.firstName.trim(),
            lastName: (row.lastName || '').trim(),
            email,
            phone: row.phone?.trim() || '',
            title: row.title?.trim() || 'Stakeholder',
            companyId,
            owner: row.owner?.trim() || activeRepName,
            status: row.status || 'On Time',
            priority: row.priority || 'Average',
            lastContactedAt: now,
            notes: [],
            createdAt: now,
            updatedAt: now,
          };
          newContacts.push(contact);
          newAudits.push(
            makeAuditEntry(
              'contact',
              contact.id,
              `${contact.firstName} ${contact.lastName}`.trim(),
              'create'
            )
          );
          imported++;
        }

        return {
          ...prev,
          companies: nextCompanies,
          contacts: [...newContacts, ...prev.contacts],
          auditLogs: [...newAudits, ...prev.auditLogs],
        };
      });

      showToast(`Imported ${imported} contacts (${skipped} skipped)`, 'success');
      return { imported, skipped };
    },
    [activeRepName, makeAuditEntry, showToast]
  );

  const bulkImportDeals = useCallback(
    (
      rows: Array<{
        title: string;
        value: number;
        stage?: DealStage;
        expectedCloseDate?: string;
        owner?: string;
        priority?: PriorityType;
        status?: StatusType;
        companyName?: string;
      }>
    ) => {
      const now = new Date().toISOString();
      let imported = 0;

      setWorkspace((prev) => {
        const newDeals: Deal[] = [];
        const newAudits: AuditLogEntry[] = [];

        for (const row of rows) {
          if (!row.title?.trim()) continue;
          const stage: DealStage =
            row.stage && row.stage in STAGE_PROBABILITIES ? row.stage : 'Discovery';
          const matchedCompany = row.companyName
            ? prev.companies.find(
                (c) => c.name.toLowerCase() === row.companyName!.trim().toLowerCase()
              )
            : prev.companies[0];
          const companyId = matchedCompany?.id ?? prev.companies[0]?.id ?? '';
          const contactId =
            prev.contacts.find((c) => c.companyId === companyId)?.id ?? prev.contacts[0]?.id ?? '';
          const closeDate = row.expectedCloseDate || addDaysToDateString(now.slice(0, 10), 21);
          const isClosed = stage === 'Closed Won' || stage === 'Closed Lost';

          const deal: Deal = {
            id: makeId('deal'),
            title: row.title.trim(),
            companyId,
            contactId,
            stage,
            value: Number(row.value) || 0,
            probability: STAGE_PROBABILITIES[stage],
            expectedCloseDate: closeDate,
            owner: row.owner?.trim() || activeRepName,
            status: computeEffectiveStatus(row.status || 'On Time', closeDate, isClosed),
            priority: row.priority || 'Average',
            lastActivityAt: now,
            notes: [],
            createdAt: now,
            updatedAt: now,
          };
          newDeals.push(deal);
          newAudits.push(makeAuditEntry('deal', deal.id, deal.title, 'create'));
          imported++;
        }

        return {
          ...prev,
          deals: [...newDeals, ...prev.deals],
          auditLogs: [...newAudits, ...prev.auditLogs],
        };
      });

      showToast(`Imported ${imported} deals from CSV`, 'success');
      return { imported };
    },
    [activeRepName, makeAuditEntry, showToast]
  );

  const clearWorkspaceData = useCallback(() => {
    clearWorkspaceStorage();
    setWorkspace(createEmptyWorkspace());
    showToast('Cleared workspace — ready for your own records', 'info');
  }, [showToast]);

  const loadDemoDataIntoWorkspace = useCallback(() => {
    const fresh = normalizeSnapshotStatuses(createSeedData());
    setWorkspace(fresh);
    showToast('Copied sample demo records into your workspace', 'success');
  }, [showToast]);

  const value: CRMContextValue = {
    companies: workspace.companies,
    contacts: workspace.contacts,
    deals: workspace.deals,
    tasks: workspace.tasks,
    quotes: workspace.quotes,
    auditLogs: workspace.auditLogs,
    trash: workspace.trash,
    theme,
    toggleTheme,
    setTheme,
    role,
    setRole,
    activeRepName,
    storageStatus,
    quickCreateOpen,
    quickCreateDefaultTab,
    openQuickCreate,
    closeQuickCreate,
    toast,
    dismissToast,
    showToast,
    findDuplicateEmail,
    findDuplicateDomain,
    duplicateEmailsCount,
    duplicateDomainsCount,
    addCompany,
    updateCompany,
    addContact,
    updateContact,
    addContactNote,
    addDeal,
    updateDeal,
    moveDealStage,
    addDealNote,
    addTask,
    updateTask,
    toggleTaskDone,
    rescheduleTask,
    addQuote,
    updateQuote,
    acceptAndSyncQuote,
    softDeleteEntity,
    restoreTrashItem,
    permanentlyDeleteTrashItem,
    emptyTrash,
    rollbackAuditEntry,
    getSnapshot,
    importSnapshot,
    bulkImportContacts,
    bulkImportDeals,
    clearWorkspaceData,
    loadDemoDataIntoWorkspace,
  };

  return <CRMContext.Provider value={value}>{children}</CRMContext.Provider>;
}

export function useCRM() {
  const ctx = useContext(CRMContext);
  if (!ctx) throw new Error('useCRM must be used within a CRMProvider');
  return ctx;
}
