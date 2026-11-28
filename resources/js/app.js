// ---- Create Event popup (F5) ----
// When the popup opens or its date changes, ask the server who is busy that
// day and only enable "Create event" if everyone is free. The server checks
// again when the form is submitted, so this is just for the user's benefit.

let eventDayRequest = 0; // increases each lookup so late answers can be ignored
let eventDayTimer = null;

async function loadEventDay(modal) {
  const dateInput = modal.querySelector('#eventDate');
  const list = modal.querySelector('#eventMembers');
  const reason = modal.querySelector('#eventBlockedReason');
  const submit = modal.querySelector('#eventSubmit');
  const date = dateInput.value;
  const thisRequest = ++eventDayRequest;

  list.replaceChildren();
  reason.textContent = '';
  submit.disabled = true;

  // value is '' while a typed date is incomplete or impossible (e.g. Feb 31)
  if (!date) {
    reason.textContent = 'Pick a date to see who is free.';
    return;
  }
  if (date < dateInput.min) {
    reason.textContent = "You can't create an event in the past.";
    return;
  }
  if (date > dateInput.max) {
    reason.textContent = 'Pick a date before 2101.';
    return;
  }

  reason.textContent = 'Checking who is free…';

  let members;
  try {
    // No users[] filter here: an event needs the whole group free.
    const response = await fetch(`${modal.dataset.dayUrl}?date=${encodeURIComponent(date)}`, {
      headers: { Accept: 'application/json' },
    });
    if (!response.ok) throw new Error(response.status);
    ({ members } = await response.json());
  } catch {
    if (thisRequest === eventDayRequest) reason.textContent = 'Could not load that day. Try again.';
    return;
  }

  // A newer lookup started while this one was waiting; let that one win.
  if (thisRequest !== eventDayRequest) return;

  for (const member of members) {
    const item = document.createElement('li');
    item.className = 'list-group-item d-flex justify-content-between px-0';
    item.textContent = member.username; // textContent, never innerHTML: usernames are user input

    const badge = document.createElement('span');
    badge.className = 'badge ' + (member.busy ? 'text-bg-danger' : 'text-bg-success');
    badge.textContent = member.busy ? 'Busy' : 'Free';

    item.append(badge);
    list.append(item);
  }

  const busy = members.filter((member) => member.busy).length;
  if (busy > 0) {
    reason.textContent = `${busy} of ${members.length} members are busy that day.`;
  } else {
    reason.textContent = 'Everyone is free that day.';
    submit.disabled = false;
  }
}

// Listening on document (not the modal itself) keeps this working after
// Livewire's wire:navigate swaps the page.
document.addEventListener('show.bs.modal', (event) => {
  if (event.target.id === 'createEventModal') loadEventDay(event.target);
});

// 'input' fires on every keystroke; 'change' covers the date picker.
// Wait 300 ms after the last one so typing a year doesn't send 4 requests.
for (const type of ['input', 'change']) {
  document.addEventListener(type, (event) => {
    if (event.target.id !== 'eventDate') return;

    const modal = event.target.closest('.modal');
    modal.querySelector('#eventSubmit').disabled = true; // off until the new date is checked
    clearTimeout(eventDayTimer);
    eventDayTimer = setTimeout(() => loadEventDay(modal), 300);
  });
}

// ---- View Event popup ----
// One shared popup; Bootstrap tells us which label opened it
// (event.relatedTarget), and we copy that label's data-* details in.
function showDeleteConfirm(modal, confirming) {
  modal.querySelector('#viewEventActions').classList.toggle('d-none', confirming);
  modal.querySelector('#viewEventDeleteForm').classList.toggle('d-none', !confirming);
}

document.addEventListener('show.bs.modal', (event) => {
  if (event.target.id !== 'viewEventModal' || !event.relatedTarget) return;

  const chip = event.relatedTarget;
  const modal = event.target;
  const description = chip.dataset.eventDescription;
  const deleteUrl = chip.dataset.eventDeleteUrl; // only present if you may delete it

  // textContent, never innerHTML: these are user-typed values
  modal.querySelector('#viewEventName').textContent = chip.dataset.eventName;
  modal.querySelector('#viewEventMeta').textContent =
    `${chip.dataset.eventDate} · Created by ${chip.dataset.eventCreator}`;

  const descriptionEl = modal.querySelector('#viewEventDescription');
  descriptionEl.textContent = description || 'No description.';
  descriptionEl.classList.toggle('text-body-secondary', !description);

  // Delete button: point the form at this event, show it only if allowed,
  // and always start on step 1 (not the "are you sure?" step).
  modal.querySelector('#viewEventDeleteForm').action = deleteUrl || '';
  modal.querySelector('#viewEventDelete').classList.toggle('d-none', !deleteUrl);
  showDeleteConfirm(modal, false);
});

document.addEventListener('click', (event) => {
  if (event.target.id === 'viewEventDelete') {
    showDeleteConfirm(event.target.closest('.modal'), true);
  }
  if (event.target.id === 'viewEventCancelDelete') {
    showDeleteConfirm(event.target.closest('.modal'), false);
  }
});


if (!window.themeToggleBound) {
      window.themeToggleBound = true;

      document.addEventListener('submit', async (event) => {
        const form = event.target.closest('#theme-toggle-form');
        if (!form) return;

        event.preventDefault();
        const input = form.querySelector('input[name="theme"]');
        const button = form.querySelector('button');
        const newTheme = input.value;
        const body = new FormData(form);

        document.documentElement.setAttribute('data-bs-theme', newTheme); // switch right away

        const response = await fetch(form.action, {
          method: 'POST',
          headers: { 'Accept': 'application/json' },
          body,
        });
        if (!response.ok) {
          location.reload(); // saving failed: reload to show the real saved theme
          return;
        }

        const next = newTheme === 'dark' ? 'light' : 'dark';
        input.value = next;
        button.textContent = newTheme === 'dark' ? 'Light mode' : 'Dark mode';
        button.setAttribute('aria-label', `Switch to ${next} mode`);
      });
    }