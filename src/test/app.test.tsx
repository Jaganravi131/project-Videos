import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App, { AppProviders } from '../App';
import * as db from '../lib/db';

function renderApp() {
  return render(
    <MemoryRouter initialEntries={['/']}>
      <AppProviders>
        <App />
      </AppProviders>
    </MemoryRouter>
  );
}

/** The shell renders two navigations (sidebar and bottom bar); use the first. */
function nav(name: string) {
  return screen.getAllByRole('link', { name })[0];
}

async function readySettings() {
  await db.putSettings({ ...db.DEFAULT_SETTINGS, onboardingDone: true, lastBackupAt: Date.now() });
}

beforeEach(async () => {
  await db.clearAll();
  document.documentElement.classList.remove('dark');
});

describe('first run', () => {
  it('shows onboarding and starts with the habits that were picked', async () => {
    const user = userEvent.setup();
    renderApp();

    expect(await screen.findByText('Welcome to Habitly')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Read 10 pages/ }));
    await user.click(screen.getByRole('button', { name: /Start with 1 selected/ }));

    await waitFor(() => expect(screen.queryByText('Welcome to Habitly')).not.toBeInTheDocument());
    expect(await screen.findByText('Read 10 pages')).toBeInTheDocument();
    expect(await db.getAllHabits()).toHaveLength(1);
  });
});

describe('tracking', () => {
  it('creates a habit, ticks it off, and shows the streak', async () => {
    const user = userEvent.setup();
    await readySettings();
    renderApp();

    await user.click(await screen.findByRole('button', { name: /Add a habit/ }));
    await user.type(screen.getByLabelText('Name'), 'Stretch');
    await user.click(screen.getByRole('button', { name: 'Create habit' }));

    expect(await screen.findByText('Stretch')).toBeInTheDocument();
    expect(screen.getByText(/Streak: 0 days/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Mark Stretch as done' }));
    await waitFor(() => expect(screen.getByText(/Streak: 1 day$/)).toBeInTheDocument());
    expect(screen.getByRole('button', { name: 'Mark Stretch as not done' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Mark Stretch as not done' }));
    await waitFor(() => expect(screen.getByText(/Streak: 0 days/)).toBeInTheDocument());
  });

  it('steps a count habit towards its target', async () => {
    const user = userEvent.setup();
    await readySettings();
    await db.putHabit({
      id: 'water',
      name: 'Water',
      emoji: '💧',
      color: 'blue',
      type: 'count',
      target: 3,
      unit: 'glasses',
      frequency: { kind: 'daily' },
      timeOfDay: 'anytime',
      reminder: null,
      notes: '',
      createdAt: '2026-01-01',
      archived: false,
      order: 0,
    });
    renderApp();

    await user.click(await screen.findByRole('button', { name: 'Increase Water' }));
    await waitFor(() => expect(screen.getByText('1/3')).toBeInTheDocument());
    await user.click(screen.getByRole('button', { name: 'Increase Water' }));
    await user.click(screen.getByRole('button', { name: 'Increase Water' }));
    await waitFor(() => expect(screen.getByText('3/3')).toBeInTheDocument());
    expect(screen.getByText(/Streak: 1 day$/)).toBeInTheDocument();
  });

  it('opens the habit detail page', async () => {
    const user = userEvent.setup();
    await readySettings();
    await db.putHabit({
      id: 'read',
      name: 'Read',
      emoji: '📖',
      color: 'violet',
      type: 'simple',
      target: 1,
      unit: '',
      frequency: { kind: 'daily' },
      timeOfDay: 'evening',
      reminder: '21:30',
      notes: 'Ten pages before bed.',
      createdAt: '2026-01-01',
      archived: false,
      order: 0,
    });
    renderApp();

    await user.click(await screen.findByRole('button', { name: /^Open Read/ }));
    expect(await screen.findByText('Last 16 weeks')).toBeInTheDocument();
    expect(screen.getByText('Ten pages before bed.')).toBeInTheDocument();
    expect(screen.getByText('21:30')).toBeInTheDocument();
  });
});

describe('journal', () => {
  it('writes an entry and shows it in the timeline', async () => {
    const user = userEvent.setup();
    await readySettings();
    renderApp();

    await screen.findAllByRole('link', { name: 'Journal' });
    await user.click(nav('Journal'));
    await user.click(await screen.findByRole('button', { name: /Write the first entry/ }));
    await user.type(screen.getByLabelText('What happened?'), 'Ran 5 km without stopping.');
    await user.click(screen.getByRole('button', { name: 'Save entry' }));

    expect(await screen.findByText('Ran 5 km without stopping.')).toBeInTheDocument();
    expect(await db.loadAll()).toMatchObject({ entries: [{ text: 'Ran 5 km without stopping.' }] });
  });
});

describe('settings', () => {
  it('switches to dark mode', async () => {
    const user = userEvent.setup();
    await readySettings();
    renderApp();

    await screen.findAllByRole('link', { name: 'Settings' });
    await user.click(nav('Settings'));
    const theme = await screen.findByRole('group', { name: 'Theme' });
    await user.click(within(theme).getByRole('button', { name: 'Dark' }));

    await waitFor(() => expect(document.documentElement.classList.contains('dark')).toBe(true));
    expect((await db.loadAll()).settings.theme).toBe('dark');
  });

  it('switches the home screen to the list view', async () => {
    const user = userEvent.setup();
    await readySettings();
    await db.putHabit({
      id: 'read',
      name: 'Read',
      emoji: '📖',
      color: 'violet',
      type: 'simple',
      target: 1,
      unit: '',
      frequency: { kind: 'daily' },
      timeOfDay: 'evening',
      reminder: null,
      notes: '',
      createdAt: '2026-01-01',
      archived: false,
      order: 0,
    });
    renderApp();

    await user.click(await screen.findByRole('button', { name: 'Switch to list view' }));
    expect(await screen.findByRole('button', { name: 'Previous week' })).toBeInTheDocument();
    expect((await db.loadAll()).settings.homeView).toBe('list');
  });
});

describe('archiving', () => {
  it('hides an archived habit from Today and lists it in Settings', async () => {
    const user = userEvent.setup();
    await readySettings();
    await db.putHabit({
      id: 'read',
      name: 'Read',
      emoji: '📖',
      color: 'violet',
      type: 'simple',
      target: 1,
      unit: '',
      frequency: { kind: 'daily' },
      timeOfDay: 'evening',
      reminder: null,
      notes: '',
      createdAt: '2026-01-01',
      archived: false,
      order: 0,
    });
    renderApp();

    await user.click(await screen.findByRole('button', { name: /^Open Read/ }));
    await user.click(await screen.findByRole('button', { name: 'Archive habit' }));

    await waitFor(() => expect(screen.queryByRole('button', { name: /^Open Read/ })).not.toBeInTheDocument());
    expect((await db.getAllHabits())[0].archived).toBe(true);

    await user.click(nav('Settings'));
    expect(await screen.findByText('Archived habits')).toBeInTheDocument();
    await user.click(screen.getByRole('link', { name: /Read/ }));
    await user.click(await screen.findByRole('button', { name: 'Restore habit' }));
    await waitFor(() => expect(screen.queryByText(/This habit is archived/)).not.toBeInTheDocument());
  });
});

const READ = {
  id: 'read',
  name: 'Read',
  emoji: 'icon:book',
  color: 'orange' as const,
  type: 'simple' as const,
  target: 1,
  unit: '',
  frequency: { kind: 'daily' as const },
  timeOfDay: 'evening' as const,
  reminder: null,
  notes: '',
  createdAt: '2026-01-01',
  archived: false,
  order: 0,
};

describe('TickOff-style home', () => {
  it('logs a day from the list-view grid', async () => {
    const user = userEvent.setup();
    await db.putSettings({ ...db.DEFAULT_SETTINGS, onboardingDone: true, lastBackupAt: Date.now(), homeView: 'list' });
    await db.putHabit(READ);
    renderApp();

    const cells = await screen.findAllByRole('button', { name: /^Read, .*: not done$/ });
    expect(cells).toHaveLength(7);
    await user.click(cells[cells.length - 1]);
    await waitFor(() => expect(screen.getAllByRole('button', { name: /^Read, .*: done$/ })).toHaveLength(1));
    expect((await db.loadAll()).logs).toHaveLength(1);
  });

  it('opens a note for the habit from its card', async () => {
    const user = userEvent.setup();
    await readySettings();
    await db.putHabit(READ);
    renderApp();

    await user.click(await screen.findByRole('button', { name: 'Add a note for Read' }));
    await user.type(screen.getByLabelText('What happened?'), 'Finished chapter 3.');
    await user.click(screen.getByRole('button', { name: 'Save entry' }));

    await waitFor(async () => {
      const { entries } = await db.loadAll();
      expect(entries).toMatchObject([{ habitId: 'read', text: 'Finished chapter 3.' }]);
    });
  });

  it('shows the week as progress rings', async () => {
    await readySettings();
    await db.putHabit(READ);
    renderApp();

    expect(await screen.findByRole('button', { name: /, today: 0 of 1 done$/ })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/^Today, \d{1,2}(st|nd|rd|th) [A-Z][a-z]{2}$/);
  });
});

describe('Android notifications', () => {
  afterEach(() => {
    delete window.AndroidBridge;
  });

  it('applies "Mark as done" presses from notifications and silences that reminder', async () => {
    await readySettings();
    await db.putHabit({ ...READ, reminder: '21:30' });
    const today = new Date();
    const key = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    let queue = JSON.stringify([{ habitId: 'read', date: key }]);
    const setReminders = vi.fn((_json: string) => 1);
    window.AndroidBridge = {
      setReminders,
      requestNotificationPermission: vi.fn(),
      hasNotificationPermission: () => true,
      setTheme: vi.fn(),
      toast: vi.fn(),
      shareFile: () => true,
      takePendingActions: () => {
        const out = queue;
        queue = '[]';
        return out;
      },
    };
    renderApp();

    await waitFor(() => expect(screen.getByRole('button', { name: 'Mark Read as not done' })).toBeInTheDocument());
    expect((await db.loadAll()).logs).toMatchObject([{ habitId: 'read', date: key, value: 1 }]);
    await waitFor(() => {
      const last = JSON.parse(setReminders.mock.calls[setReminders.mock.calls.length - 1][0]);
      expect(last).toMatchObject([{ habitId: 'read', skipUntil: key }]);
    });
  });
});

describe('back button', () => {
  it('closes the open dialog first, and reports when nothing is open', async () => {
    const user = userEvent.setup();
    await readySettings();
    renderApp();

    await user.click((await screen.findAllByRole('button', { name: 'New habit' }))[0]);
    expect(screen.getByRole('dialog', { name: 'New habit' })).toBeInTheDocument();

    let handled = false;
    act(() => {
      handled = window.habitlyHandleBack!();
    });
    expect(handled).toBe(true);
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'New habit' })).not.toBeInTheDocument());
    expect(window.habitlyHandleBack!()).toBe(false);
  });
});
