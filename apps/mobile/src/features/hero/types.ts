export type HeroScreen = 'home' | 'nearby' | 'task' | 'proof' | 'chat' | 'earnings' | 'wallet' | 'availability' | 'incentives' | 'profile' | 'kyc' | 'support' | 'legal';
export type TaskStatus = 'offered' | 'accepted' | 'arriving' | 'arrived' | 'in_progress' | 'proof_required' | 'submitted' | 'completed';
export type TaskCategory = 'Pickup & Drop' | 'Shopping' | 'Personal Assistant' | 'Queue Assistance';

export interface NearbyTask {
  id: string; category: TaskCategory; title: string; pickup: string; dropoff: string; pickupDistanceKm: number;
  totalDistanceKm: number; durationMin: number; earnings: number; customerName: string; customerRating: number;
  tags: string[]; featured?: boolean; postedMinutesAgo: number;
}
export interface TaskStep { id: string; label: string; complete: boolean; }
export interface ActiveTask extends NearbyTask {
  status: TaskStatus; customerPhone: string; instructions: string; expenseBudget?: number; actualExpense?: number;
  waitingSeconds: number; steps: TaskStep[];
}
export interface Transaction { id: string; title: string; subtitle: string; amount: number; kind: 'credit' | 'debit' | 'pending'; }
export interface ChatMessage { id: string; sender: 'hero' | 'customer' | 'system'; body: string; time: string; }
export interface HeroProfile { name: string; initials: string; rating: number; completedTasks: number; memberSince: string; bio: string; languages: string[]; skills: string[]; }
