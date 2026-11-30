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
    if (thisRequest === eventDayRequest) {
      reason.textContent = "Couldn't load who is free, but you can still create the event.";
      submit.disabled = false;
    }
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
  reason.textContent = busy > 0
    ? `${busy} of ${members.length} members are busy that day. You can still create the event.`
    : 'Everyone is free that day.';
  submit.disabled = false;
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





















// ---- Reopen a modal after a failed form submit ----
// Blade adds data-open-on-load to a modal whose form had validation errors
// (Create Group, Join Group, Create Event), so the user sees the error.
function openFlaggedModals() {
  document.querySelectorAll('.modal[data-open-on-load]').forEach((modal) => {
    bootstrap.Modal.getOrCreateInstance(modal).show();
  });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', openFlaggedModals);
} else {
  openFlaggedModals();
}
document.addEventListener('livewire:navigated', openFlaggedModals);

// ---- Mark a day busy/free without reloading (F4) ----
document.addEventListener('submit', async (event) => {
  const form = event.target.closest('form.availability-toggle');
  if (!form) return;

  event.preventDefault();
  const button = form.querySelector('button');
  button.disabled = true;

  try {
    const response = await fetch(form.action, {
      method: 'POST',
      headers: { Accept: 'application/json' },
      body: new FormData(form),
    });
    if (!response.ok) throw new Error(response.status);

    const data = await response.json();
    button.classList.remove('status-allFree', 'status-half', 'status-allBusy');
    button.classList.add('status-' + data.status);
    button.querySelector('.cell-count').textContent = `${data.busyCount}/${data.memberCount} busy`;
    button.querySelector('.cell-status').textContent = data.busy ? "You're busy" : '';
    button.setAttribute('aria-pressed', data.busy);
    if (form.dataset.selected) location.reload(); // day panel is open: refresh its list
  } catch {
    location.reload(); // something went wrong: show the real saved state
  } finally {
    button.disabled = false;
  }
});

// ---- "Are you sure?" dialog (replaces confirm()) ----
// Any form with data-confirm="message" asks first in #confirmModal.
// Optional: data-confirm-button="Delete" and data-confirm-style="danger".
let formAwaitingConfirm = null;
let confirmedForm = null;

document.addEventListener('submit', (event) => {
  const form = event.target;
  if (!form.matches('form[data-confirm]')) return;

  // Second time through (after clicking the dialog's button): let it submit.
  if (form === confirmedForm) {
    confirmedForm = null;
    return;
  }

  event.preventDefault();
  formAwaitingConfirm = form;

  const modal = document.getElementById('confirmModal');
  const okButton = modal.querySelector('#confirmModalOk');
  modal.querySelector('#confirmModalMessage').textContent = form.dataset.confirm;
  okButton.textContent = form.dataset.confirmButton || 'Confirm';
  okButton.className = 'btn btn-' + (form.dataset.confirmStyle || 'danger');

  bootstrap.Modal.getOrCreateInstance(modal).show();
});

document.addEventListener('click', (event) => {
  if (event.target.id !== 'confirmModalOk' || !formAwaitingConfirm) return;

  bootstrap.Modal.getInstance(document.getElementById('confirmModal')).hide();
  confirmedForm = formAwaitingConfirm;
  formAwaitingConfirm = null;
  confirmedForm.requestSubmit();
});