export type UserRole = 'Admin' | 'Sales Manager' | 'Sales Rep';

export type StatusType = 'On Time' | 'Pending' | 'Late' | 'Done';

export type PriorityType = 'Critical' | 'Average' | 'Least Priority';

export type ThemeMode = 'light' | 'dark';

export type DealStage =
  | 'Discovery'
  | 'Qualified'
  | 'Proposal'
  | 'Negotiation'
  | 'Closed Won'
  | 'Closed Lost';

export type EntityType = 'contact' | 'company' | 'deal' | 'task' | 'quote';

export interface NoteEntry {
  id: string;
  content: string;
  author: string;
  authorRole: UserRole;
  createdAt: string;
}

export interface Company {
  id: string;
  name: string;
  domain: string;
  industry: string;
  size: string;
  annualRevenue: number;
  location: string;
  status: StatusType;
  priority: PriorityType;
  createdAt: string;
  updatedAt: string;
}

export interface Contact {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  title: string;
  companyId: string;
  owner: string;
  status: StatusType;
  priority: PriorityType;
  lastContactedAt: string;
  notes: NoteEntry[];
  createdAt: string;
  updatedAt: string;
}

export interface Deal {
  id: string;
  title: string;
  companyId: string;
  contactId: string;
  stage: DealStage;
  value: number;
  probability: number;
  expectedCloseDate: string;
  owner: string;
  status: StatusType;
  priority: PriorityType;
  lastActivityAt: string;
  notes: NoteEntry[];
  createdAt: string;
  updatedAt: string;
}

export interface Task {
  id: string;
  title: string;
  description: string;
  dueDate: string;
  status: StatusType;
  priority: PriorityType;
  owner: string;
  relatedDealId?: string;
  relatedContactId?: string;
  completedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface QuoteLineItem {
  id: string;
  description: string;
  quantity: number;
  unitPrice: number;
  discountPercent: number;
}

export interface Quote {
  id: string;
  quoteNumber: string;
  title: string;
  dealId: string;
  companyId: string;
  status: StatusType;
  priority: PriorityType;
  validUntil: string;
  taxRate: number;
  lineItems: QuoteLineItem[];
  notes: string;
  syncedToDealAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AuditLogEntry {
  id: string;
  entityType: EntityType;
  entityId: string;
  entityName: string;
  action: 'create' | 'update' | 'delete' | 'restore' | 'rollback' | 'sync';
  field?: string;
  previousValue?: unknown;
  newValue?: unknown;
  actorRole: UserRole;
  actorName: string;
  timestamp: string;
  reverted?: boolean;
}

export interface TrashItem {
  id: string;
  entityType: EntityType;
  entityId: string;
  entityName: string;
  data: Contact | Company | Deal | Task | Quote;
  deletedBy: UserRole;
  deletedAt: string;
}

export interface CRMDataSnapshot {
  version: number;
  exportedAt: string;
  companies: Company[];
  contacts: Contact[];
  deals: Deal[];
  tasks: Task[];
  quotes: Quote[];
  auditLogs: AuditLogEntry[];
  trash: TrashItem[];
}
