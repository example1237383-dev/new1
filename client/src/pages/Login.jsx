import { useState } from 'react';
import { useApp } from '../state/AppState';
import { api } from '../lib/api';
import { Badge, Button, Field, Notice, Spinner } from '../components/ui';
import { IconAlert, IconCap, IconCheck, IconShield, IconSparkles, IconSync } from '../components/icons';

const DEPARTMENTS = ['Computer Engineering', 'Information Technology', 'Electronics & Telecommunication', 'Mechanical Engineering', 'Civil Engineering', 'Electrical Engineering', 'Other'];

export default function Login() {
  const { login, register, applySyncPayload, toast } = useApp();
  const [mode, setMode] = useState('login');
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    studentId: '',
    registrationNumber: '',
    department: 'Computer Engineering',
    course: 'B.E. Computer Engineering',
    semester: '5',
  });

  const set = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }));

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    setBusy('submit');
    try {
      if (mode === 'login') {
        await login(form.email.trim(), form.password);
      } else {
        await register({
          name: form.name.trim(),
          email: form.email.trim(),
          password: form.password,
          profile: {
            studentId: form.studentId.trim(),
            registrationNumber: form.registrationNumber.trim(),
            department: form.department,
            course: form.course,
            semester: form.semester,
          },
        });
        toast('Account created. Connect the LMS extension to synchronize attendance.', 'success');
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy('');
    }
  };

  const openDemo = async () => {
    setError('');
    setBusy('demo');
    try {
      const data = await api.auth.demo();
      applySyncPayload(data);
      // A full reload guarantees the provider re-reads the session and summary.
      window.location.assign('/');
    } catch (err) {
      setError(err.message);
      setBusy('');
    }
  };

  return (
    <div className="grid min-h-dvh lg:grid-cols-[1.05fr_1fr]">
      <div className="relative hidden flex-col justify-between overflow-hidden p-10 lg:flex" style={{ background: 'var(--panel)' }}>
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(700px 420px at 15% 0%, color-mix(in srgb, var(--accent) 22%, transparent), transparent 65%), radial-gradient(600px 400px at 90% 90%, color-mix(in srgb, var(--accent-2) 18%, transparent), transparent 60%)',
          }}
        />
        <div className="relative">
          <div className="flex items-center gap-3">
            <span className="grid h-11 w-11 place-items-center rounded-2xl text-white" style={{ background: 'linear-gradient(135deg, var(--accent), var(--accent-2))' }}>
              <IconCap size={22} />
            </span>
            <div>
              <p className="text-base font-semibold tracking-tight">GVP IHLR</p>
              <p className="muted text-[0.7rem] font-semibold uppercase tracking-[0.16em]">AI Student Attendance</p>
            </div>
          </div>

          <h1 className="mt-12 max-w-md text-[2rem] font-semibold leading-[1.15] tracking-tight">
            Your attendance, synchronized from the LMS you already use.
          </h1>
          <p className="muted mt-3 max-w-md text-sm leading-relaxed">
            The dashboard reads attendance that the LMS has already delivered to your own logged-in browser session — through a
            browser extension you install and authorize. No LMS password, no session cookie, no scraping other students.
          </p>

          <ul className="mt-8 space-y-3">
            {[
              ['Authorized browser sync', 'The extension reads only your own attendance page and the responses your session already received.'],
              ['Deduplicated records', 'Repeated syncs update existing records instead of duplicating them.'],
              ['AI insights from real data', 'Trends and predictions are computed from your synchronized records and labelled as estimates.'],
              ['Manual import fallback', 'If the LMS blocks extension access, import an export file — nothing is invented.'],
            ].map(([title, detail]) => (
              <li key={title} className="flex gap-2.5">
                <span className="mt-0.5" style={{ color: 'var(--good)' }}>
                  <IconCheck size={16} />
                </span>
                <div>
                  <p className="text-sm font-semibold">{title}</p>
                  <p className="muted text-xs leading-relaxed">{detail}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <p className="muted relative text-[0.7rem]">
          LMS reference: gvpihlr-lms.in/student · Not affiliated with the LMS vendor · Attendance figures are only as current as
          your last synchronization.
        </p>
      </div>

      <div className="flex items-center justify-center p-5 sm:p-8">
        <div className="w-full max-w-md">
          <div className="mb-5 flex items-center gap-2.5 lg:hidden">
            <span className="grid h-9 w-9 place-items-center rounded-xl text-white" style={{ background: 'linear-gradient(135deg, var(--accent), var(--accent-2))' }}>
              <IconCap size={18} />
            </span>
            <div>
              <p className="text-sm font-semibold">GVP IHLR Attendance AI</p>
              <p className="muted text-[0.68rem]">Student dashboard</p>
            </div>
          </div>

          <div className="panel p-5 sm:p-6">
            <div className="mb-4 flex gap-1 rounded-xl p-1" style={{ background: 'var(--panel-soft)' }}>
              {['login', 'register'].map((option) => (
                <button
                  key={option}
                  type="button"
                  onClick={() => {
                    setMode(option);
                    setError('');
                  }}
                  className="flex-1 rounded-lg px-3 py-2 text-xs font-semibold transition"
                  style={{
                    background: mode === option ? 'var(--panel)' : 'transparent',
                    color: mode === option ? 'var(--text)' : 'var(--muted)',
                    boxShadow: mode === option ? 'var(--shadow)' : 'none',
                  }}
                >
                  {option === 'login' ? 'Sign in' : 'Create account'}
                </button>
              ))}
            </div>

            <h2 className="text-lg font-semibold tracking-tight">
              {mode === 'login' ? 'Welcome back' : 'Create your student account'}
            </h2>
            <p className="muted mt-1 text-xs leading-relaxed">
              {mode === 'login'
                ? 'Sign in to see your synchronized attendance and AI analysis.'
                : 'Your dashboard login is separate from the LMS — it never stores your LMS password.'}
            </p>

            <form className="mt-4 space-y-3" onSubmit={submit}>
              {mode === 'register' ? (
                <>
                  <Field label="Full name" htmlFor="name">
                    <input id="name" className="input" value={form.name} onChange={set('name')} autoComplete="name" required maxLength={120} />
                  </Field>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Field label="Student ID" htmlFor="studentId" hint="As shown in the LMS">
                      <input id="studentId" className="input" value={form.studentId} onChange={set('studentId')} maxLength={40} />
                    </Field>
                    <Field label="Registration number" htmlFor="registrationNumber">
                      <input id="registrationNumber" className="input" value={form.registrationNumber} onChange={set('registrationNumber')} maxLength={40} />
                    </Field>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Field label="Department" htmlFor="department">
                      <select id="department" className="input" value={form.department} onChange={set('department')}>
                        {DEPARTMENTS.map((department) => (
                          <option key={department} value={department}>
                            {department}
                          </option>
                        ))}
                      </select>
                    </Field>
                    <Field label="Semester" htmlFor="semester">
                      <select id="semester" className="input" value={form.semester} onChange={set('semester')}>
                        {['1', '2', '3', '4', '5', '6', '7', '8'].map((semester) => (
                          <option key={semester} value={semester}>
                            Semester {semester}
                          </option>
                        ))}
                      </select>
                    </Field>
                  </div>
                  <Field label="Course" htmlFor="course">
                    <input id="course" className="input" value={form.course} onChange={set('course')} maxLength={120} />
                  </Field>
                </>
              ) : null}

              <Field label="Email" htmlFor="email">
                <input
                  id="email"
                  type="email"
                  className="input"
                  value={form.email}
                  onChange={set('email')}
                  autoComplete="email"
                  required
                  placeholder="you@example.com"
                />
              </Field>

              <Field label="Password" htmlFor="password" hint={mode === 'register' ? 'At least 8 characters.' : undefined}>
                <input
                  id="password"
                  type="password"
                  className="input"
                  value={form.password}
                  onChange={set('password')}
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  required
                  minLength={mode === 'register' ? 8 : undefined}
                  placeholder="••••••••"
                />
              </Field>

              {error ? (
                <Notice tone="bad" title="Could not continue" icon={<IconAlert size={17} />}>
                  {error}
                </Notice>
              ) : null}

              <Button type="submit" variant="primary" className="w-full justify-center" loading={busy === 'submit'} disabled={Boolean(busy)}>
                {mode === 'login' ? 'Sign in' : 'Create account'}
              </Button>
            </form>

            <div className="my-4 flex items-center gap-3">
              <span className="h-px flex-1" style={{ background: 'var(--panel-border)' }} />
              <span className="muted text-[0.65rem] font-semibold uppercase tracking-wider">or</span>
              <span className="h-px flex-1" style={{ background: 'var(--panel-border)' }} />
            </div>

            <Button onClick={openDemo} className="w-full justify-center" disabled={Boolean(busy)}>
              {busy === 'demo' ? <Spinner size={15} /> : <IconSparkles size={15} />}
              Explore with sample data
            </Button>
            <p className="muted mt-2 text-[0.68rem] leading-relaxed">
              Opens a shared demo workspace. Every figure is generated sample data and is labelled as such — never your real attendance.
            </p>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            <Badge tone="muted">
              <IconShield size={12} /> No LMS credentials stored
            </Badge>
            <Badge tone="muted">
              <IconSync size={12} /> Authorized sync only
            </Badge>
          </div>
        </div>
      </div>
    </div>
  );
}
