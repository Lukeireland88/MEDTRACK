import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CalendarDays,
  Check,
  ChevronDown,
  Clock3,
  Download,
  FileClock,
  HeartPulse,
  LockKeyhole,
  Palette,
  Pill,
  ShieldCheck,
  Smartphone,
  Sparkles,
  X,
} from 'lucide-react';
import GoogleMark from '../components/GoogleMark';
import MicrosoftMark from '../components/MicrosoftMark';
import Button from '../components/ui/Button';

interface LandingPageProps {
  onSignIn: () => void;
  onCreateAccount: () => void;
}

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
};

const freePoints = [
  'Completely free to use',
  'No subscriptions',
  'No advertising',
];

const featureCards = [
  {
    icon: CalendarDays,
    title: 'Daily medication log',
    description:
      'Set daily times, selected days or repeating courses, then record each dose in a clear daily medication log.',
  },
  {
    icon: Clock3,
    title: 'Flexible and as-needed recording',
    description:
      'Log flexible or as-needed doses with a timestamp, including medicines that do not follow a fixed slot.',
  },
  {
    icon: HeartPulse,
    title: 'Personal health diary',
    description:
      'Keep notes, measurements and observations in a personal health diary alongside your medication record.',
  },
  {
    icon: FileClock,
    title: 'Medication history tracker',
    description:
      'Use the medication history tracker to look back over a chosen period, filter the history and export a CSV or printable PDF when you need a copy.',
  },
  {
    icon: Palette,
    title: 'Customisable appearance and sessions',
    description:
      'Choose a background colour, left- or right-handed controls, and the session names that fit your day.',
  },
];

function isStandaloneDisplay(): boolean {
  if (typeof window === 'undefined') return false;
  const media = window.matchMedia('(display-mode: standalone)').matches;
  const iosStandalone = 'standalone' in navigator && Boolean((navigator as Navigator & { standalone?: boolean }).standalone);
  return media || iosStandalone;
}

export default function LandingPage({ onSignIn, onCreateAccount }: LandingPageProps) {
  const [installEvent, setInstallEvent] = useState<BeforeInstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(isStandaloneDisplay);

  useEffect(() => {
    const onBeforeInstall = (event: Event) => {
      event.preventDefault();
      setInstallEvent(event as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setInstalled(true);
      setInstallEvent(null);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  const handleInstall = async () => {
    if (!installEvent) return;
    await installEvent.prompt();
    const choice = await installEvent.userChoice;
    if (choice.outcome === 'accepted') setInstalled(true);
    setInstallEvent(null);
  };

  return (
    <div className="min-h-screen overflow-x-hidden bg-white text-slate-900">
      <header className="relative z-20 border-b border-slate-200/80 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-8">
          <a href="#top" className="flex items-center gap-3" aria-label="My Meds Record home">
            <span
              className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-brand-500 via-brand-600 to-brand-800 text-white shadow-brand-sm"
              aria-hidden
            >
              <Pill className="h-5 w-5" strokeWidth={2.2} />
            </span>
            <span className="text-xl font-bold tracking-tight">My Meds Record</span>
          </a>

          <div className="flex items-center gap-2">
            <Button variant="ghost" onClick={onSignIn} className="px-3 sm:px-4">
              Sign in
            </Button>
            <Button onClick={onCreateAccount} className="hidden sm:inline-flex">
              Create account
            </Button>
          </div>
        </div>
      </header>

      <main id="top">
        <section className="relative isolate overflow-hidden">
          <div
            className="absolute inset-x-0 top-0 -z-10 h-[46rem] bg-gradient-to-b from-brand-50 via-sky-50/70 to-white"
            aria-hidden
          />
          <div
            className="absolute -right-36 top-24 -z-10 h-80 w-80 rounded-full bg-brand-200/45 blur-3xl"
            aria-hidden
          />
          <div
            className="absolute -left-36 top-72 -z-10 h-72 w-72 rounded-full bg-cyan-100/70 blur-3xl"
            aria-hidden
          />

          <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 pb-16 pt-16 sm:px-6 sm:pt-24 lg:grid-cols-[1.02fr_0.98fr] lg:px-8 lg:pb-20 lg:pt-28">
            <div className="max-w-2xl">
              <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-brand-200 bg-white/80 px-3 py-1.5 text-sm font-semibold text-brand-800 shadow-sm">
                <Sparkles className="h-4 w-4" aria-hidden />
                Completely free to use
              </div>
              <h1 className="text-4xl font-bold leading-[1.08] tracking-tight text-slate-950 sm:text-5xl lg:text-6xl">
                Free medication tracker UK
              </h1>
              <p className="mt-6 max-w-xl text-lg leading-8 text-slate-600 sm:text-xl">
                My Meds Record is a medication record app for keeping a daily medication log,
                reviewing a medication history tracker, and writing a personal health diary. No
                subscriptions and no advertising.
              </p>

              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <Button onClick={onCreateAccount} className="px-6 py-3.5 text-base shadow-brand">
                  Create a free account
                  <ArrowRight className="h-5 w-5" aria-hidden />
                </Button>
                <Button variant="secondary" onClick={onSignIn} className="px-6 py-3.5 text-base">
                  I already have an account
                </Button>
              </div>

              <p className="mt-4 flex items-start gap-2.5 text-sm leading-6 text-slate-600">
                <span className="mt-0.5 flex shrink-0 items-center gap-1.5" aria-hidden>
                  <GoogleMark className="h-4 w-4" />
                  <MicrosoftMark className="h-4 w-4" />
                </span>
                <span>
                  Create a free account with Google, Microsoft, or email. Google and Microsoft only
                  confirm who you are. Your medication records stay in your account.
                </span>
              </p>

              <ul className="mt-6 flex flex-wrap gap-2">
                {freePoints.map((point) => (
                  <li
                    key={point}
                    className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-sm font-semibold text-emerald-900"
                  >
                    <Check className="h-4 w-4" strokeWidth={3} aria-hidden />
                    {point}
                  </li>
                ))}
              </ul>

              <p className="mt-5 flex items-center gap-2 text-sm text-slate-500">
                <LockKeyhole className="h-4 w-4 text-brand-600" aria-hidden />
                Your medications and logs are private to your account.
              </p>
            </div>

            <div className="relative mx-auto w-full max-w-lg lg:mx-0 lg:ml-auto">
              <div className="absolute inset-8 -z-10 rounded-[2rem] bg-brand-400/20 blur-3xl" aria-hidden />
              <div className="rounded-[1.75rem] border border-white/90 bg-white/80 p-3 shadow-2xl shadow-brand-900/10 ring-1 ring-slate-200/70 backdrop-blur sm:p-5">
                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3 sm:p-4">
                  <div className="flex items-center justify-between gap-3 px-1 pb-4">
                    <h2 className="text-xl font-bold tracking-tight text-slate-950">
                      Today
                    </h2>
                    <div className="rounded-xl bg-brand-600 p-2 text-white shadow-brand-sm">
                      <Pill className="h-5 w-5" aria-hidden />
                    </div>
                  </div>

                  <div className="flex gap-1.5 overflow-x-auto rounded-t-xl border border-slate-200 bg-white px-2 py-2">
                    <span className="inline-flex items-center gap-1.5 rounded-xl border border-brand-600 bg-brand-50 px-2.5 py-1.5 text-sm font-semibold text-brand-800">
                      Morning
                      <span className="inline-flex min-w-[1.25rem] items-center justify-center rounded-full bg-brand-600 px-1.5 py-0.5 text-[11px] font-bold leading-none text-white">
                        1
                      </span>
                    </span>
                    <span className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-sm font-semibold text-slate-800">
                      Evening
                      <span className="inline-flex min-w-[1.25rem] items-center justify-center rounded-full bg-slate-200 px-1.5 py-0.5 text-[11px] font-bold leading-none text-slate-600">
                        0
                      </span>
                    </span>
                  </div>

                  <div className="space-y-2 rounded-b-xl border-x border-b border-slate-200 bg-white/60 p-2">
                    <MedicationPreview name="Morning tablet" detail="Daily" status="taken" />
                    <MedicationPreview name="Vitamin supplement" detail="Daily" status="pending" />
                    <MedicationPreview name="Daily medication" detail="Daily" status="notTaken" />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section id="features" className="border-y border-slate-200 bg-slate-50/80 py-20 sm:py-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-2xl text-center">
              <p className="text-sm font-bold uppercase tracking-[0.16em] text-brand-700">
                Clear by design
              </p>
              <h2 className="mt-3 text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl">
                A medication record app without the clutter
              </h2>
              <p className="mt-4 text-lg leading-8 text-slate-600">
                This free medication tracker is built for everyday recording and for looking back
                later. There are no subscriptions and no advertising.
              </p>
            </div>

            <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {featureCards.map(({ icon: Icon, title, description }) => (
                <article
                  key={title}
                  className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition-transform duration-200 hover:-translate-y-1 hover:shadow-lg"
                >
                  <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-100 text-brand-700">
                    <Icon className="h-6 w-6" aria-hidden />
                  </span>
                  <h3 className="mt-5 text-lg font-bold text-slate-950">{title}</h3>
                  <p className="mt-2 text-sm leading-6 text-slate-600">{description}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="py-20 sm:py-24">
          <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-2 lg:px-8">
            <div>
              <p className="text-sm font-bold uppercase tracking-[0.16em] text-brand-700">
                More than a tick list
              </p>
              <h2 className="mt-3 text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl">
                Keep the daily log and health diary together
              </h2>
              <p className="mt-5 text-lg leading-8 text-slate-600">
                Add notes and observations to your personal health diary alongside the daily
                medication log, then use the medication history tracker when you want to look back
                over a particular period.
              </p>

              <ul className="mt-7 space-y-4 text-slate-700">
                <Benefit>Record taken and not-taken doses</Benefit>
                <Benefit>Log notes, measurements and observations</Benefit>
                <Benefit>Review and export a filtered history</Benefit>
                <Benefit>Use it comfortably on phone, tablet or computer</Benefit>
              </ul>
            </div>

            <div className="rounded-3xl border border-slate-200 bg-slate-50 p-4 shadow-2xl shadow-slate-900/10 sm:p-6">
              <div className="flex items-center gap-3 px-1">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-100 text-brand-700">
                  <FileClock className="h-6 w-6" aria-hidden />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold uppercase tracking-wider text-brand-700">History</p>
                  <h3 className="font-bold text-slate-950">Medication history tracker</h3>
                </div>
              </div>

              <div className="mt-5 grid grid-cols-2 gap-2 text-xs font-semibold text-slate-700">
                <div className="rounded-lg border border-slate-200 bg-white px-3 py-2">Last 7 days</div>
                <div className="rounded-lg border border-slate-200 bg-white px-3 py-2">All events</div>
              </div>

              <div className="mt-3 overflow-hidden rounded-xl border border-slate-200 bg-white">
                <div className="flex items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-3 py-2">
                  <span className="text-xs text-slate-600">3 events</span>
                  <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800">
                    <Download className="h-3.5 w-3.5" aria-hidden />
                    Export CSV
                  </span>
                </div>
                <div className="divide-y divide-slate-100">
                  <HistoryPreviewRow time="Today, 8:05 AM" name="Morning tablet" status="Taken" tone="green" />
                  <HistoryPreviewRow time="Yesterday, 8:10 PM" name="Daily medication" status="Not taken" tone="rose" />
                  <HistoryPreviewRow time="Yesterday, 3:15 PM" name="General note" status="Note" tone="amber" />
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="border-y border-slate-200 bg-slate-50/80 py-20 sm:py-24">
          <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
            <p className="text-sm font-bold uppercase tracking-[0.16em] text-brand-700">
              Why it exists
            </p>
            <h2 className="mt-3 text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl">
              Made from real-life medication and health records
            </h2>
            <p className="mt-5 text-lg leading-8 text-slate-600">
              My Meds Record was created from real-life experience of managing medication and health
              records: remembering what is due, noting what was taken, and keeping observations and
              measurements in one place. It is a personal project, offered in the UK so that
              record-keeping can stay calm, clear and easy to look back on.
            </p>
          </div>
        </section>

        <section id="install" className="py-20 sm:py-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="grid items-start gap-10 lg:grid-cols-[0.9fr_1.1fr]">
              <div>
                <p className="text-sm font-bold uppercase tracking-[0.16em] text-brand-700">
                  On your home screen
                </p>
                <h2 className="mt-3 text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl">
                  Install My Meds Record
                </h2>
                <p className="mt-5 text-lg leading-8 text-slate-600">
                  My Meds Record can be installed as an app on your phone, tablet or computer. After
                  installation it opens from your home screen or app list, without the usual browser
                  bars.
                </p>
                {installed ? (
                  <p className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-900">
                    This device is already using the installed app.
                  </p>
                ) : installEvent ? (
                  <Button onClick={() => void handleInstall()} className="mt-6 px-5 py-3">
                    <Smartphone className="h-5 w-5" aria-hidden />
                    Install app
                  </Button>
                ) : null}
              </div>

              <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-1">
                <InstallStep
                  title="iPhone or iPad"
                  steps={[
                    'Open My Meds Record in Safari.',
                    'Tap the Share button.',
                    'Choose Add to Home Screen, then Add.',
                  ]}
                />
                <InstallStep
                  title="Android"
                  steps={[
                    'Open My Meds Record in Chrome.',
                    'Tap the menu button.',
                    'Choose Install app or Add to Home screen.',
                  ]}
                />
                <InstallStep
                  title="Computer"
                  steps={[
                    'Open My Meds Record in Chrome or Edge.',
                    'Use the install icon in the address bar, or the browser menu.',
                    'Confirm Install.',
                  ]}
                />
              </div>
            </div>
          </div>
        </section>

        <section id="privacy" className="px-4 pb-20 sm:px-6 sm:pb-24 lg:px-8">
          <div className="mx-auto max-w-6xl overflow-hidden rounded-3xl bg-brand-700 shadow-xl shadow-brand-900/15">
            <div className="grid gap-8 px-6 py-10 text-white sm:px-10 sm:py-12 lg:grid-cols-[auto_1fr] lg:items-center lg:px-14">
              <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-white/10 ring-1 ring-white/20">
                <ShieldCheck className="h-8 w-8" aria-hidden />
              </span>
              <div>
                <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
                  Your account, your records
                </h2>
                <p className="mt-3 max-w-3xl leading-7 text-brand-100">
                  My Meds Record uses account-based access so your medication and tracking records are
                  kept separate from other users. You can sign in with Google, Microsoft, or email.
                  Google and Microsoft only confirm who you are. Never share your login, and only use
                  My Meds Record on devices you trust.
                </p>
              </div>
            </div>
          </div>
        </section>

        <section className="border-t border-slate-200 bg-white py-20 sm:py-24">
          <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
            <p className="text-sm font-bold uppercase tracking-[0.16em] text-brand-700">
              Common questions
            </p>
            <h2 className="mt-3 text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl">
              Using My Meds Record
            </h2>
            <dl className="mt-8 space-y-6">
              <div>
                <dt className="text-lg font-bold text-slate-950">
                  Is this a free medication tracker for the UK?
                </dt>
                <dd className="mt-2 text-base leading-7 text-slate-600">
                  Yes. My Meds Record is free to use in the United Kingdom, with no subscription and
                  no advertising.
                </dd>
              </div>
              <div>
                <dt className="text-lg font-bold text-slate-950">
                  Do I need a password?
                </dt>
                <dd className="mt-2 text-base leading-7 text-slate-600">
                  You can continue with Google or Microsoft. You can also create an account with
                  email and a password. Google and Microsoft only confirm who you are. Your
                  medication records stay in your account.
                </dd>
              </div>
              <div>
                <dt className="text-lg font-bold text-slate-950">
                  Can I keep a daily medication log?
                </dt>
                <dd className="mt-2 text-base leading-7 text-slate-600">
                  Yes. You can organise medications into daily sessions, record taken and not-taken
                  doses, and log flexible or as-needed doses with a timestamp.
                </dd>
              </div>
              <div>
                <dt className="text-lg font-bold text-slate-950">
                  Does it include a medication history tracker?
                </dt>
                <dd className="mt-2 text-base leading-7 text-slate-600">
                  Yes. The history view lets you look back over a chosen period, filter what you
                  recorded, and export a CSV or printable PDF copy.
                </dd>
              </div>
              <div>
                <dt className="text-lg font-bold text-slate-950">
                  Can I use it as a personal health diary?
                </dt>
                <dd className="mt-2 text-base leading-7 text-slate-600">
                  Yes. Alongside the medication record you can keep notes, visits, measurements and
                  observations that you choose to enter. It is a personal record-keeping tool, not
                  medical advice.
                </dd>
              </div>
            </dl>
          </div>
        </section>

        <section className="bg-slate-950 py-20 text-white sm:py-24">
          <div className="mx-auto max-w-3xl px-4 text-center sm:px-6">
            <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
              Ready for a clearer view of your medication?
            </h2>
            <p className="mx-auto mt-4 max-w-2xl text-lg leading-8 text-slate-300">
              Create a free account with Google, Microsoft, or email, then set up your first
              medication record in just a few minutes. There is no subscription and no advertising.
            </p>
            <Button onClick={onCreateAccount} className="mt-8 px-7 py-3.5 text-base">
              Get started
              <ArrowRight className="h-5 w-5" aria-hidden />
            </Button>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-col gap-5 px-4 py-8 text-sm text-slate-500 sm:px-6 md:flex-row md:items-center md:justify-between lg:px-8">
          <div className="flex items-center gap-2 font-semibold text-slate-700">
            <Pill className="h-4 w-4 text-brand-600" aria-hidden />
            My Meds Record
          </div>
          <div className="flex flex-col gap-3 md:items-end">
            <p className="max-w-2xl leading-6 md:text-right">
              My Meds Record is a personal record-keeping tool, not medical advice. Always follow the
              instructions provided by your doctor, pharmacist or medication packaging.
            </p>
            <nav className="flex flex-wrap gap-x-4 gap-y-1 md:justify-end" aria-label="Legal">
              <Link
                to="/privacy"
                className="font-semibold text-brand-700 hover:text-brand-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
              >
                Privacy
              </Link>
              <Link
                to="/terms"
                className="font-semibold text-brand-700 hover:text-brand-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
              >
                Terms
              </Link>
            </nav>
          </div>
        </div>
      </footer>
    </div>
  );
}

function MedicationPreview({
  name,
  detail,
  status,
}: {
  name: string;
  detail: string;
  status: 'taken' | 'pending' | 'notTaken';
}) {
  const taken = status === 'taken';
  const notTaken = status === 'notTaken';

  return (
    <div
      className={`flex items-center gap-3 rounded-xl border p-3 shadow-sm ${
        taken
          ? 'border-emerald-200 bg-emerald-50'
          : notTaken
            ? 'border-rose-200 bg-rose-50'
            : 'border-slate-200 bg-white'
      }`}
    >
      <span
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-600"
      >
        <Pill className="h-4 w-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span className={`block truncate text-sm font-bold ${taken ? 'text-slate-500 line-through' : 'text-slate-900'}`}>
          {name}
        </span>
        <span className="block text-xs text-slate-500">{detail}</span>
      </span>
      <span className={`inline-flex min-h-8 w-[5.75rem] overflow-hidden rounded-md border text-xs font-semibold ${
        taken
          ? 'border-emerald-600 bg-emerald-600 text-white'
          : notTaken
            ? 'border-rose-400 bg-rose-50 text-rose-800'
            : 'border-slate-300 bg-white text-slate-700'
      }`}>
        <span className="flex flex-1 items-center justify-center px-1.5">
          {taken ? <Check className="h-4 w-4" strokeWidth={2.5} /> : notTaken ? <X className="h-4 w-4" strokeWidth={2.5} /> : 'Log dose'}
        </span>
        <span className={`flex w-7 items-center justify-center border-l ${taken ? 'border-emerald-500' : notTaken ? 'border-rose-300' : 'border-slate-200'}`}>
          <ChevronDown className="h-3.5 w-3.5" />
        </span>
      </span>
    </div>
  );
}

function Benefit({ children }: { children: React.ReactNode }) {
  return (
    <li className="flex items-start gap-3">
      <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
        <Check className="h-4 w-4" strokeWidth={3} aria-hidden />
      </span>
      <span>{children}</span>
    </li>
  );
}

function InstallStep({ title, steps }: { title: string; steps: string[] }) {
  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <h3 className="text-base font-bold text-slate-950">{title}</h3>
      <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm leading-6 text-slate-600">
        {steps.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
    </article>
  );
}

function HistoryPreviewRow({
  time,
  name,
  status,
  tone,
}: {
  time: string;
  name: string;
  status: string;
  tone: 'green' | 'rose' | 'amber';
}) {
  const toneClasses = {
    green: 'bg-emerald-100 text-emerald-800',
    rose: 'bg-rose-100 text-rose-800',
    amber: 'bg-amber-100 text-amber-800',
  };

  return (
    <div className="flex items-center gap-3 px-3 py-3">
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold text-slate-900">{name}</p>
        <p className="mt-0.5 text-xs text-slate-500">{time}</p>
      </div>
      <span className={`rounded-full px-2 py-1 text-[11px] font-bold ${toneClasses[tone]}`}>
        {status}
      </span>
    </div>
  );
}
