import { Check } from 'lucide-react';
import type { PlanTier } from '../types';

interface BillingViewProps {
  currentPlan: PlanTier;
  usage: {
    channels: number;
    posts: number;
    seats: number;
    media: number;
  };
  stripeConfigured: boolean;
  onSelectPlan: (tier: PlanTier) => Promise<void>;
}

const PLAN_SPECS: Array<{
  id: PlanTier;
  name: string;
  audience: string;
  price: string;
  cadence: string;
  limits: { channels: number; posts: number; seats: number; media: number };
  highlights: string[];
}> = [
  {
    id: 'free',
    name: 'Starter',
    audience: 'For testing solo workflows',
    price: '$0',
    cadence: 'per month',
    limits: { channels: 3, posts: 30, seats: 1, media: 25 },
    highlights: ['3 connected channels', '30 posts stored per workspace', '1 team seat', 'AI caption writer & calendar'],
  },
  {
    id: 'creator',
    name: 'Creator',
    audience: 'For consistent daily creators',
    price: '$19',
    cadence: 'per month',
    limits: { channels: 10, posts: 250, seats: 2, media: 200 },
    highlights: ['10 connected channels', '250 scheduled posts', '2 team seats', 'Multi-platform AI repurposing'],
  },
  {
    id: 'pro',
    name: 'Pro',
    audience: 'For growing brands & small teams',
    price: '$49',
    cadence: 'per month',
    limits: { channels: 25, posts: 1000, seats: 6, media: 1000 },
    highlights: ['25 connected channels', '1,000 scheduled posts', '6 team seats & approvals', 'Unified inbox & webhooks'],
  },
  {
    id: 'agency',
    name: 'Agency',
    audience: 'For multi-client operations',
    price: '$119',
    cadence: 'per month',
    limits: { channels: 100, posts: 5000, seats: 25, media: 5000 },
    highlights: ['100 connected channels', '5,000 scheduled posts', '25 team seats', 'Direct API & CSV reporting'],
  },
];

function UsageMeter({ label, used, limit }: { label: string; used: number; limit: number }) {
  const pct = Math.min(100, Math.round((used / Math.max(1, limit)) * 100));
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-xs">
        <span className="text-slate-600 dark:text-slate-400">{label}</span>
        <span className="font-mono tabular-nums text-slate-900 dark:text-white">
          {used} / {limit.toLocaleString()}
        </span>
      </div>
      <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
        <div
          style={{ width: `${pct}%` }}
          className={`h-full rounded-full ${pct >= 90 ? 'bg-amber-500' : 'bg-blue-600'}`}
        />
      </div>
    </div>
  );
}

export function BillingView({ currentPlan, usage, stripeConfigured, onSelectPlan }: BillingViewProps) {
  const activeSpec = PLAN_SPECS.find((p) => p.id === currentPlan) || PLAN_SPECS[0];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
          Plans & workspace usage
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          {stripeConfigured
            ? 'Stripe billing keys detected on the server.'
            : 'Workspace plan tier is saved locally in your database. Add STRIPE_SECRET_KEY & STRIPE_WEBHOOK_SECRET in server environment to enable live checkout.'}
        </p>
      </div>

      {/* Live Usage Meters */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <UsageMeter label="Connected channels" used={usage.channels} limit={activeSpec.limits.channels} />
        <UsageMeter label="Workspace posts" used={usage.posts} limit={activeSpec.limits.posts} />
        <UsageMeter label="Team seats" used={usage.seats} limit={activeSpec.limits.seats} />
        <UsageMeter label="Media assets" used={usage.media} limit={activeSpec.limits.media} />
      </div>

      {/* Plans Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {PLAN_SPECS.map((plan) => {
          const isCurrent = plan.id === currentPlan;
          return (
            <div
              key={plan.id}
              className={`bg-white dark:bg-slate-900 border rounded-xl p-5 flex flex-col justify-between gap-5 ${
                isCurrent ? 'border-blue-600 dark:border-blue-500' : 'border-slate-200 dark:border-slate-800'
              }`}
            >
              <div className="space-y-3">
                <div>
                  <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">{plan.name}</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{plan.audience}</p>
                </div>
                <div className="flex items-baseline gap-1">
                  <span className="font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-white">{plan.price}</span>
                  <span className="text-xs text-slate-500">{plan.cadence}</span>
                </div>
                <ul className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-400">
                  {plan.highlights.map((h) => (
                    <li key={h} className="flex items-start gap-2">
                      <Check className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
                      <span>{h}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <button
                type="button"
                disabled={isCurrent}
                onClick={() => onSelectPlan(plan.id)}
                className={`w-full py-2 rounded-lg text-xs font-medium transition-colors ${
                  isCurrent
                    ? 'bg-slate-100 dark:bg-slate-800 text-slate-500 cursor-default'
                    : 'bg-blue-600 text-white hover:bg-blue-700'
                }`}
              >
                {isCurrent ? 'Active workspace plan' : `Switch to ${plan.name}`}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
