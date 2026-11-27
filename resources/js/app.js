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