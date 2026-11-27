<x-layout :group="$group">
  @php
    $filtered = $selectedIds->count() < $members->count();
    $who = $filtered ? 'selected members' : 'members';
  @endphp

  <style>
    .cal-card {
      border: 1px solid var(--bs-border-color);
      border-radius: 12px;
      overflow: hidden;
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.06);
    }

    /* 1px gaps over a grey background draw the divider lines between cells */
    .cal-grid {
      display: grid;
      grid-template-columns: repeat(7, 1fr);
      gap: 1px;
      background: var(--bs-border-color);
    }

    .cal-dayname {
      background: var(--bs-body-bg);
      text-align: center;
      padding: 0.75rem 0;
      font-weight: 500;
      color: var(--bs-body-color);
    }

    .cal-empty {
      background: #f8fafc;
      min-height: 110px;
    }

    .calendar-cell {
      display: block;
      width: 100%;
      height: 100%;
      min-height: 110px;
      padding: 0.75rem;
      border: 0;
      border-radius: 0;
      text-align: left;
      background: var(--bs-body-bg);
      color: #111827;
    }

    .calendar-cell:hover {
      filter: brightness(0.96);
    }

    .calendar-cell:focus-visible {
      outline: 3px solid #0d6efd;
      outline-offset: -3px;
    }

    .cal-daynum {
      font-size: 1.4rem;
      font-weight: 700;
      line-height: 1;
    }

    .cell-count {
      display: block;
      margin-top: 0.4rem;
      font-size: 0.75rem;
      color: #374151;
    }

    .cell-status {
      display: inline-block;
      margin-top: 0.25rem;
      font-size: 0.75rem;
      font-weight: 600;
      color: #842029;
    }

    .calendar-cell.is-selected {
      box-shadow: inset 0 0 0 3px #0d6efd;
    }

    /* Group availability colours */
    .status-allFree {
      background: #bbf7d0;
    }

    .status-half {
      background: #fef08a;
    }

    .status-allBusy {
      background: #fecaca;
    }



    .legend-swatch {
      display: inline-block;
      width: 28px;
      height: 28px;
      border-radius: 4px;
      border: 1px solid var(--bs-border-color);
      vertical-align: middle;
    }

    .icon-btn {
      width: 38px;
      height: 38px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      font-size: 1.1rem;
    }
  </style>

  <div class="p-4">
    <div class="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4">
      <h1 class="h2 fw-bold mb-0">{{ $first->format('F Y') }}</h1>

      <div class="d-flex align-items-center gap-2">
        {{-- Week10:CreateEvent. --}}
        <form method="GET" action="/group/{{ $group->id }}/calendar" class="d-flex gap-1" role="search">
          @if ($filtered)
            @foreach ($selectedIds as $id)
              <input type="hidden" name="users[]" value="{{ $id }}">
            @endforeach
          @endif
          <label for="date-search" class="visually-hidden">Go to date</label>
          <input type="date" id="date-search" name="date" class="form-control"
            value="{{ $selectedDate?->format('Y-m-d') }}" required>
          <button type="submit" class="btn btn-outline-secondary">Go</button>
        </form>
        <div class="dropdown">
          <button class="btn btn-outline-secondary dropdown-toggle" type="button" data-bs-toggle="dropdown"
            data-bs-auto-close="outside" aria-expanded="false">
            Filter users{{ $filtered ? ' (' . $selectedIds->count() . ')' : '' }}
          </button>
          <div class="dropdown-menu dropdown-menu-end p-3" style="min-width: 240px;">
            <form method="GET" action="/group/{{ $group->id }}/calendar">
              <input type="hidden" name="year" value="{{ $first->year }}">
              <input type="hidden" name="month" value="{{ $first->month }}">
              @if ($selectedDate)
                <input type="hidden" name="date" value="{{ $selectedDate->format('Y-m-d') }}">
              @endif
              <div class="fw-semibold small mb-2">Filter by user</div>
              @foreach ($members as $m)
                <div class="form-check">
                  <input class="form-check-input" type="checkbox" name="users[]" value="{{ $m->user_id }}"
                    id="filter-user-{{ $m->user_id }}" @checked($selectedIds->contains($m->user_id))>
                  <label class="form-check-label" for="filter-user-{{ $m->user_id }}">
                    {{ $m->user->username }}
                  </label>
                </div>
              @endforeach

              <div class="d-flex gap-2 mt-3">
                <a class="btn btn-outline-secondary btn-sm flex-fill"
                  href="/group/{{ $group->id }}/calendar?year={{ $first->year }}&month={{ $first->month }}">Show
                  everyone</a>
                <button type="submit" class="btn btn-primary btn-sm flex-fill">Apply</button>
              </div>
            </form>
          </div>
        </div>

        <a class="btn btn-outline-secondary icon-btn" aria-label="Previous month"
          href="{{ request()->fullUrlWithQuery(['year' => $prev->year, 'month' => $prev->month, 'date' => null]) }}">&lsaquo;</a>
        <a class="btn btn-outline-secondary icon-btn" aria-label="Next month"
          href="{{ request()->fullUrlWithQuery(['year' => $next->year, 'month' => $next->month, 'date' => null]) }}">&rsaquo;</a>
        <a class="btn btn-outline-secondary icon-btn" aria-label="Group settings"
          href="/group/{{ $group->id }}">&#9776;</a>
      </div>
    </div>
    @error('date')
      <div class="text-danger small mb-3">{{ $message }}</div>
    @enderror
    <div class="cal-card">
      <div class="cal-grid">
        @foreach (['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as $dayName)
          <div class="cal-dayname">{{ $dayName }}</div>
        @endforeach
        @foreach ($cells as $cell)
          @if ($cell['inMonth'])
            <form action="/group/{{ $group->id }}/availability" method="POST" class="availability-toggle m-0" @if ($cell['selected']) data-selected="1" @endif>
              @csrf
              <input type="hidden" name="date" value="{{ $cell['date']->format('Y-m-d') }}">
              @if ($filtered)
                @foreach ($selectedIds as $id)
                  <input type="hidden" name="users[]" value="{{ $id }}">
                @endforeach
              @endif
              <button type="submit"
                class="calendar-cell status-{{ $cell['status'] }} {{ $cell['selected'] ? 'is-selected' : '' }}"
                aria-pressed="{{ $cell['meBusy'] ? 'true' : 'false' }}" aria-label="{{ $cell['date']->format('F j') }} ">
                <span class="cal-daynum">{{ $cell['date']->day }}</span>
                <span class="cell-count">{{ $cell['busyCount'] }}/{{ $selectedIds->count() }} busy</span>
                <span class="cell-status">{{ $cell['meBusy'] ? "You're busy" : '' }}</span>
              </button>
            </form>
          @else
            <div class="cal-empty" aria-hidden="true"></div>
          @endif
        @endforeach
      </div>
    </div>

    <div class="d-flex flex-wrap justify-content-center gap-4 mt-4 small">
      <span><span class="legend-swatch status-allFree me-2"></span>All {{ $who }} free</span>
      <span><span class="legend-swatch status-half me-2"></span>Some {{ $who }} busy</span>
      <span><span class="legend-swatch status-allBusy me-2"></span>All {{ $who }} busy</span>
    </div>
    @if ($dayDetails)
      <div class="card mt-4 mx-auto" style="max-width: 420px;">
        <div class="card-body">
          <div class="d-flex justify-content-between align-items-center mb-2">
            <h2 class="h6 fw-bold mb-0">{{ $selectedDate->format('l, F j') }}</h2>
            <a href="{{ request()->fullUrlWithQuery(['date' => null]) }}" class="small">Close</a>
          </div>
          <ul class="list-group list-group-flush">
            @foreach ($dayDetails as $person)
              <li class="list-group-item d-flex justify-content-between px-0">
                {{ $person['username'] }}
                <span class="badge {{ $person['busy'] ? 'text-bg-danger' : 'text-bg-success' }}">
                  {{ $person['busy'] ? 'Busy' : 'Free' }}
                </span>
              </li>
            @endforeach
          </ul>
                    <div class="mt-3">
            @if ($eventBlockedReason === null)
              <button type="button" class="btn btn-primary w-100"
                data-bs-toggle="modal" data-bs-target="#createEventModal">
                Create event
              </button>
            @else
              <button type="button" class="btn btn-secondary w-100" disabled
                aria-describedby="event-blocked-reason">
                Create event
              </button>
              <p id="event-blocked-reason" class="small text-body-secondary mt-2 mb-0">
                {{ $eventBlockedReason }}
              </p>
            @endif
          </div>
        </div>
      </div>
    @endif
  </div>

  <script>
    if (!window.availabilityToggleBound) {
      window.availabilityToggleBound = true;

      document.addEventListener('submit', async (event) => {
        const form = event.target.closest('form.availability-toggle');
        if (!form) return;

        event.preventDefault();
        const button = form.querySelector('button');
        button.disabled = true;

        try {
          const response = await fetch(form.action, {
            method: 'POST',
            headers: { 'Accept': 'application/json' },
            body: new FormData(form),
          });
          if (!response.ok) throw new Error(response.status);

          const data = await response.json();
          button.classList.remove('status-allFree', 'status-half', 'status-allBusy');
          button.classList.add('status-' + data.status);
          button.querySelector('.cell-count').textContent = `${data.busyCount}/${data.memberCount} busy`;
          button.querySelector('.cell-status').textContent = data.busy ? "You're busy" : '';
          button.setAttribute('aria-pressed', data.busy);
          if (form.dataset.selected) location.reload();
        } catch (error) {
          location.reload(); // something went wrong: reload to show the real state
        } finally {
          button.disabled = false;
        }
      });
    }
  </script>
</x-layout>