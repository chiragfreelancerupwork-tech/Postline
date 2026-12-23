import { ArrowRight, CalendarDays, LineChart, Layers, PenLine, ShieldCheck, Globe2 } from 'lucide-react';
import { GENERATED_MEDIA } from '../types';
import { PLATFORM_LIST } from '../lib/platforms';
import { PlatformMark, SafeImage } from './PlatformIcon';

interface LandingAuthViewProps {
  onSignIn: () => void;
  signingIn: boolean;
  authError: string;
}

export function LandingAuthView({ onSignIn, signingIn, authError }: LandingAuthViewProps) {
  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-slate-50/90 dark:bg-slate-950/90 backdrop-blur-md border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="font-display text-xl font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0"
          >
            Postline
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600 dark:text-slate-400">
            <a href="#features" className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              Features
            </a>
            <a href="#platforms" className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              Platforms
            </a>
            <a href="#workflow" className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              Workflow
            </a>
            <a href="#security" className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              Cloud Sync
            </a>
          </nav>

          <button
            type="button"
            onClick={onSignIn}
            disabled={signingIn}
            className="px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
          >
            {signingIn ? 'Signing in...' : 'Sign in with Google'}
          </button>
        </div>
      </header>

      <main id="top">
        {/* Hero Split */}
        <section className="max-w-6xl mx-auto px-6 pt-14 pb-12 lg:pt-20 lg:pb-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center">
              <p className="text-xs font-medium text-blue-700 dark:text-blue-400 mb-3">
                Plan · Compose · Schedule · Analyze
              </p>
              <h1
                className="font-display font-bold tracking-tight text-slate-900 dark:text-white leading-[1.08] mb-5"
                style={{ fontSize: 'clamp(2.25rem, 4vw, 3.5rem)', textWrap: 'balance' }}
              >
                One calm workspace for every social channel.
              </h1>
              <p className="text-base text-slate-600 dark:text-slate-400 leading-relaxed max-w-xl mb-8">
                Draft once, adapt copy per platform with live native previews, schedule across a visual calendar and automated posting queue, generate captions in any language, and track campaign results from a single cloud workspace.
              </p>

              <div className="flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={onSignIn}
                  disabled={signingIn}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 disabled:opacity-60 transition-colors whitespace-nowrap"
                >
                  {signingIn ? 'Connecting account...' : 'Open workspace'}
                  <ArrowRight className="w-4 h-4" />
                </button>
                <a
                  href="#features"
                  className="px-5 py-3 rounded-lg border border-slate-300 dark:border-slate-700 text-sm font-medium text-slate-800 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-900 transition-colors whitespace-nowrap"
                >
                  Explore capabilities
                </a>
              </div>

              {authError && (
                <p className="mt-4 text-sm text-red-600 dark:text-red-400">{authError}</p>
              )}

              <p className="mt-6 text-xs text-slate-500 dark:text-slate-400">
                9 supported platforms · Server-side AI writing studio · CSV import & export
              </p>
            </div>

            <div className="lg:col-span-6">
              <SafeImage
                src={GENERATED_MEDIA.heroDesk}
                alt="Editorial workspace desk prepared for multi-platform content scheduling"
                className="w-full h-72 sm:h-96 lg:h-full rounded-xl border border-slate-200 dark:border-slate-800"
              />
            </div>
          </div>

          {/* 4-column full-width KPI / capability strip */}
          <div className="mt-12 pt-8 border-t border-slate-200 dark:border-slate-800 grid grid-cols-2 lg:grid-cols-4 gap-6">
            <div>
              <div className="font-mono tabular-nums text-2xl font-semibold text-slate-900 dark:text-white">9</div>
              <div className="text-sm text-slate-600 dark:text-slate-400 mt-1">Social platforms with live previews</div>
            </div>
            <div>
              <div className="font-mono tabular-nums text-2xl font-semibold text-slate-900 dark:text-white">3</div>
              <div className="text-sm text-slate-600 dark:text-slate-400 mt-1">Calendar views: Month, Week & Queue</div>
            </div>
            <div>
              <div className="font-mono tabular-nums text-2xl font-semibold text-slate-900 dark:text-white">6</div>
              <div className="text-sm text-slate-600 dark:text-slate-400 mt-1">AI writing modes & repurposing</div>
            </div>
            <div>
              <div className="font-mono tabular-nums text-2xl font-semibold text-slate-900 dark:text-white">100%</div>
              <div className="text-sm text-slate-600 dark:text-slate-400 mt-1">Private cloud-synced database</div>
            </div>
          </div>
        </section>

        {/* Features */}
        <section id="features" className="max-w-6xl mx-auto px-6 py-16 border-t border-slate-200 dark:border-slate-800">
          <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white mb-3">
            Everything required to run modern social publishing
          </h2>
          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400 max-w-2xl mb-10">
            Built with the daily workflows creators, agencies, and founders rely on — without cluttered menus or fragmented tabs.
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[
              {
                icon: PenLine,
                title: 'Multi-Platform Composer',
                desc: 'Write a master post, override captions per channel, build threads and carousels, schedule first comments, and check character limits live.',
              },
              {
                icon: CalendarDays,
                title: 'Visual Calendar & Queue',
                desc: 'Switch between month, week, and list views. Define recurring posting time slots and push drafts into the next available slot automatically.',
              },
              {
                icon: Layers,
                title: 'AI Studio & Repurposing',
                desc: 'Turn one rough brief into tailored native drafts for Instagram, X, LinkedIn, TikTok, Threads, and YouTube Shorts in English, Gujarati, Hindi, or any language.',
              },
              {
                icon: LineChart,
                title: 'Analytics & CSV Reports',
                desc: 'Track impressions, engagement rate, top-performing posts, and platform breakdown over time with one-click CSV import and export.',
              },
              {
                icon: ShieldCheck,
                title: 'Approval Workflow & Templates',
                desc: 'Move posts through Draft, In Review, Approved, Scheduled, and Published states with reviewer notes, saved templates, and hashtag sets.',
              },
              {
                icon: Globe2,
                title: 'Media Library & Webhooks',
                desc: 'Organize reusable images and vertical reel covers by ratio and tags, then connect HTTPS webhooks or platform OAuth tokens when ready to go live.',
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6"
                >
                  <Icon className="w-5 h-5 text-blue-600 dark:text-blue-400 mb-4" />
                  <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white mb-2">
                    {item.title}
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">{item.desc}</p>
                </div>
              );
            })}
          </div>
        </section>

        {/* Platforms */}
        <section id="platforms" className="max-w-6xl mx-auto px-6 py-16 border-t border-slate-200 dark:border-slate-800">
          <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white mb-2">
            Supported channels
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 mb-8">
            Tailored character counts, aspect ratio guidelines, and live preview templates for nine major networks.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {PLATFORM_LIST.map((p) => (
              <div
                key={p.id}
                className="flex items-center gap-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4"
              >
                <PlatformMark platform={p.id} size="lg" />
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">{p.name}</div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums mt-0.5">
                    {p.maxChars.toLocaleString()} chars · {p.recommendedRatio}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Workflow & Security note */}
        <section id="workflow" className="max-w-6xl mx-auto px-6 py-16 border-t border-slate-200 dark:border-slate-800">
          <div id="security" className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-2">01. Capture</p>
              <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white mb-2">
                Draft and repurpose faster
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Store reusable templates, hashtag groups, and media assets in your private cloud library so every campaign starts half-built.
              </p>
            </div>
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-2">02. Schedule</p>
              <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white mb-2">
                Approve and lock the calendar
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Review exact platform previews before publishing, route drafts through approval status, and fill weekly posting slots cleanly.
              </p>
            </div>
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-2">03. Publish & measure</p>
              <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white mb-2">
                Live webhooks & clear insights
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Dispatch scheduled payloads to HTTPS webhooks or add platform OAuth credentials later. Track every post’s reach and engagement in one place.
              </p>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 dark:border-slate-800 py-8">
        <div className="max-w-6xl mx-auto px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-400">
          <span>Postline · Multi-platform social media scheduling workspace</span>
          <button
            type="button"
            onClick={onSignIn}
            className="text-slate-700 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400 font-medium transition-colors"
          >
            Sign in to workspace
          </button>
        </div>
      </footer>
    </div>
  );
}
