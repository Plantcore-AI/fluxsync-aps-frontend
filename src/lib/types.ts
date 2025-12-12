export type TaskType = 'production' | 'setup' | 'maintenance';
export type TaskStatus = 'normal' | 'late' | 'early';

export interface Task {
  id: string;
  name: string;
  resourceId: string;

  // hours relative to a horizon start (e.g., day 0 00:00)
  startHour: number;
  duration: number;

  type: TaskType;

  isRush?: boolean;
  isLocked?: boolean;
  status: TaskStatus;

  // Diff fields for Ghost Layer
  baselineStart?: number;
  baselineResourceId?: string;

  // Optional: for richer mock explanations
  orderId?: string;
  productCode?: string;
  customerName?: string;
  dueHour?: number; // for late/OTD calc
}

export interface Resource {
  id: string;
  name: string;
  group: string;
  capacity: number;
  tasks: Task[];
}

export interface ImpactedOrder {
  orderId: string;
  customerName: string;
  delayDays: number;
  reason: string;
  evidence?: {
    taskIds?: string[];
    resourceIds?: string[];
    metricKeys?: string[];
  };
}

export interface SimulationMetrics {
  makespan: number;
  setupTimeLoss: number;
  onTimeRate: number;
  stabilityScore: number;
}

export interface SimulationResult {
  metrics: SimulationMetrics;
  metricsDelta: Partial<Record<keyof SimulationMetrics, number>>;
  resources: Resource[];
  impactedOrders: ImpactedOrder[];
  aiInsights: string[];
}

