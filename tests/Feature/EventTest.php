<?php

namespace Tests\Feature;

use App\Models\Availability;
use App\Models\Event;
use App\Models\Group;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Feature\Concerns\CreatesUsers;
use Tests\TestCase;

/**
 * Week 11: creating, viewing and deleting events (F5).
 *
 * Rule: any member can create an event on any day from today on, even if
 * some members are busy. Only the event's creator or the group admin can
 * delete it.
 */
class EventTest extends TestCase
{
    use CreatesUsers;
    use RefreshDatabase;

    private User $admin;

    private Group $group;

    protected function setUp(): void
    {
        parent::setUp();
        $this->withoutVite();

        // Freeze "today" so the past-date rule gives the same result every
        // time the tests run, no matter what day it really is.
        $this->travelTo('2026-11-01 12:00:00');

        $this->admin = $this->makeUser();
        $this->group = $this->makeGroup($this->admin);
    }

    // ---- Helpers -------------------------------------------------------------

    private function eventsUrl(?Group $group = null): string
    {
        return '/group/'.($group ?? $this->group)->id.'/events';
    }

    private function eventUrl(Event $event, ?Group $group = null): string
    {
        return $this->eventsUrl($group).'/'.$event->id;
    }

    private function calendarUrl(array $query = []): string
    {
        return '/group/'.$this->group->id.'/calendar?'.http_build_query($query);
    }

    private function validForm(array $overrides = []): array
    {
        return array_merge([
            'event_date' => '2026-11-20',
            'event_name' => 'Team Lunch',
            'event_description' => 'Pizza at noon',
        ], $overrides);
    }

    private function makeEvent(User $creator, array $overrides = []): Event
    {
        return Event::create(array_merge([
            'group_id' => $this->group->id,
            'created_by_user_id' => $creator->id,
            'name' => 'Team Lunch',
            'description' => '',
            'date' => '2026-11-20',
        ], $overrides));
    }

    private function markBusy(User $user, string $date): void
    {
        Availability::create([
            'group_id' => $this->group->id,
            'user_id' => $user->id,
            'date' => $date,
            'status' => 'busy',
        ]);
    }

    private static function cellFor(array $cells, string $date): array
    {
        foreach ($cells as $cell) {
            if ($cell['date']->format('Y-m-d') === $date) {
                return $cell;
            }
        }

        self::fail("No calendar cell for $date");
    }

    // ---- Creating events -----------------------------------------------------

    public function test_member_can_create_an_event_on_a_free_day(): void
    {
        // Arrange: nobody has marked themselves busy, so the day is free.

        // Act: submit the Create Event form.
        $response = $this->actingAs($this->admin)->post($this->eventsUrl(), $this->validForm());

        // Assert: we're sent back to that day, and exactly one event was saved
        // with the right details.
        $response->assertRedirect($this->calendarUrl(['date' => '2026-11-20']));

        $this->assertSame(1, Event::count());

        $event = Event::first();
        $this->assertSame('Team Lunch', $event->name);
        $this->assertSame('Pizza at noon', $event->description);
        // Compare as a string: SQLite stores it as '2026-11-20 00:00:00'.
        $this->assertSame('2026-11-20', $event->date->toDateString());
        $this->assertSame($this->group->id, $event->group_id);
        $this->assertSame($this->admin->id, $event->created_by_user_id);
    }

    public function test_member_can_create_an_event_on_a_busy_day(): void
    {
        $alice = $this->makeUser();
        $this->addMember($this->group, $alice);
        $this->markBusy($alice, '2026-11-20');

        $this->actingAs($this->admin)
            ->post($this->eventsUrl(), $this->validForm())
            ->assertRedirect($this->calendarUrl(['date' => '2026-11-20']));

        $this->assertSame(1, Event::count());
    }

    public function test_a_regular_member_can_create_events_too(): void
    {
        $alice = $this->makeUser();
        $this->addMember($this->group, $alice);

        $this->actingAs($alice)->post($this->eventsUrl(), $this->validForm());

        $this->assertSame($alice->id, Event::first()?->created_by_user_id);
    }

    public function test_description_is_optional(): void
    {
        $this->actingAs($this->admin)
            ->post($this->eventsUrl(), $this->validForm(['event_description' => '']))
            ->assertSessionHasNoErrors();

        // The column isn't nullable, so an empty description is saved as ''.
        $this->assertSame('', Event::first()?->description);
    }

    public function test_events_can_be_created_today_but_not_in_the_past(): void
    {
        $this->actingAs($this->admin)
            ->post($this->eventsUrl(), $this->validForm(['event_date' => '2026-11-01']))
            ->assertSessionHasNoErrors();

        $this->actingAs($this->admin)
            ->post($this->eventsUrl(), $this->validForm(['event_date' => '2026-10-31']))
            ->assertSessionHasErrors('event_date');

        $this->assertSame(1, Event::count());
    }

    public function test_bad_input_is_rejected(): void
    {
        $badForms = [
            'missing name' => ['event_name' => ''],
            'name too long' => ['event_name' => str_repeat('a', 101)],
            'description too long' => ['event_description' => str_repeat('a', 1001)],
            'missing date' => ['event_date' => ''],
            'impossible date' => ['event_date' => '2026-02-31'],
            'wrong date format' => ['event_date' => '11/20/2026'],
            'date too far ahead' => ['event_date' => '2101-01-01'],
        ];

        foreach ($badForms as $case => $override) {
            $field = array_key_first($override);

            $this->actingAs($this->admin)
                ->from($this->calendarUrl())
                ->post($this->eventsUrl(), $this->validForm($override))
                ->assertSessionHasErrors($field);

            // Checked every time, so a case that wrongly succeeds is named.
            $this->assertSame(0, Event::count(), "The '$case' form should not have saved an event");
        }
    }

    public function test_html_in_an_event_name_is_stored_as_text_and_shown_escaped(): void
    {
        $this->actingAs($this->admin)->post($this->eventsUrl(), $this->validForm([
            'event_name' => '<script>alert(1)</script>',
        ]));

        $this->actingAs($this->admin)
            ->get($this->calendarUrl(['year' => 2026, 'month' => 11]))
            ->assertOk()
            ->assertDontSee('<script>alert(1)</script>', false)
            ->assertSee('&lt;script&gt;alert(1)&lt;/script&gt;', false);
    }

    public function test_create_returns_json_for_api_clients(): void
    {
        $this->actingAs($this->admin)
            ->postJson($this->eventsUrl(), $this->validForm())
            ->assertCreated()
            ->assertJson([
                'name' => 'Team Lunch',
                'group_id' => $this->group->id,
                'created_by_user_id' => $this->admin->id,
            ]);
    }

    public function test_bad_input_returns_422_json_for_api_clients(): void
    {
        $this->actingAs($this->admin)
            ->postJson($this->eventsUrl(), $this->validForm(['event_name' => '']))
            ->assertUnprocessable()
            ->assertJsonValidationErrors('event_name');
    }

    public function test_non_member_cannot_create_an_event(): void
    {
        $outsider = $this->makeUser();

        $this->actingAs($outsider)
            ->post($this->eventsUrl(), $this->validForm())
            ->assertForbidden();

        $this->assertSame(0, Event::count());
    }

    public function test_guest_cannot_create_an_event(): void
    {
        $this->post($this->eventsUrl(), $this->validForm())
            ->assertRedirect('/login');

        $this->assertSame(0, Event::count());
    }

    // ---- Viewing events on the calendar -----------------------------------------

    public function test_events_show_on_their_day_in_the_calendar(): void
    {
        $this->makeEvent($this->admin, ['name' => 'Team Lunch', 'date' => '2026-11-20']);

        $this->actingAs($this->admin)
            ->get($this->calendarUrl(['year' => 2026, 'month' => 11]))
            ->assertOk()
            ->assertSee('Team Lunch')
            ->assertViewHas('cells', function (array $cells) {
                return self::cellFor($cells, '2026-11-20')['events']->pluck('name')->all() === ['Team Lunch']
                    && self::cellFor($cells, '2026-11-21')['events']->isEmpty();
            });
    }

    public function test_events_from_other_groups_are_not_shown(): void
    {
        $otherGroup = $this->makeGroup($this->admin, ['name' => 'Other Group']);
        $this->makeEvent($this->admin, ['group_id' => $otherGroup->id, 'name' => 'Secret Party']);

        $this->actingAs($this->admin)
            ->get($this->calendarUrl(['year' => 2026, 'month' => 11]))
            ->assertOk()
            ->assertDontSee('Secret Party');
    }

    public function test_delete_button_link_is_only_given_to_the_creator_or_admin(): void
    {
        $alice = $this->makeUser();
        $bob = $this->makeUser();
        $this->addMember($this->group, $alice);
        $this->addMember($this->group, $bob);
        $event = $this->makeEvent($alice);
        $deleteUrl = 'data-event-delete-url="'.$this->eventUrl($event).'"';

        foreach ([$alice, $this->admin] as $allowed) {
            $this->actingAs($allowed)
                ->get($this->calendarUrl(['year' => 2026, 'month' => 11]))
                ->assertSee($deleteUrl, false);
        }

        $this->actingAs($bob)
            ->get($this->calendarUrl(['year' => 2026, 'month' => 11]))
            ->assertSee('Team Lunch')
            ->assertDontSee($deleteUrl, false);
    }

    // ---- Deleting events -----------------------------------------------------

    public function test_creator_can_delete_their_event(): void
    {
        $alice = $this->makeUser();
        $this->addMember($this->group, $alice);
        $event = $this->makeEvent($alice);

        $this->actingAs($alice)
            ->from($this->calendarUrl(['year' => 2026, 'month' => 11]))
            ->delete($this->eventUrl($event))
            ->assertRedirect($this->calendarUrl(['year' => 2026, 'month' => 11]));

        $this->assertModelMissing($event);
    }

    public function test_admin_can_delete_someone_elses_event(): void
    {
        $alice = $this->makeUser();
        $this->addMember($this->group, $alice);
        $event = $this->makeEvent($alice);

        $this->actingAs($this->admin)->delete($this->eventUrl($event));

        $this->assertModelMissing($event);
    }

    public function test_regular_member_cannot_delete_someone_elses_event(): void
    {
        $alice = $this->makeUser();
        $bob = $this->makeUser();
        $this->addMember($this->group, $alice);
        $this->addMember($this->group, $bob);
        $event = $this->makeEvent($alice);

        $this->actingAs($bob)
            ->delete($this->eventUrl($event))
            ->assertForbidden();

        $this->assertModelExists($event);
    }

    public function test_creator_who_left_the_group_cannot_delete_their_event(): void
    {
        $alice = $this->makeUser();
        $membership = $this->addMember($this->group, $alice);
        $event = $this->makeEvent($alice);
        $membership->delete(); // Alice leaves the group

        $this->actingAs($alice)
            ->delete($this->eventUrl($event))
            ->assertForbidden();

        $this->assertModelExists($event);
    }

    public function test_event_cannot_be_deleted_through_another_groups_url(): void
    {
        // The admin runs both groups, so only scopeBindings() stops this.
        $otherGroup = $this->makeGroup($this->admin, ['name' => 'Other Group']);
        $event = $this->makeEvent($this->admin);

        $this->actingAs($this->admin)
            ->delete($this->eventUrl($event, $otherGroup))
            ->assertNotFound();

        $this->assertModelExists($event);
    }

    public function test_delete_returns_json_for_api_clients(): void
    {
        $event = $this->makeEvent($this->admin);

        $this->actingAs($this->admin)
            ->deleteJson($this->eventUrl($event))
            ->assertOk()
            ->assertExactJson(['deleted' => true]);

        $this->assertModelMissing($event);
    }

    public function test_guest_cannot_delete_an_event(): void
    {
        $event = $this->makeEvent($this->admin);

        $this->delete($this->eventUrl($event))->assertRedirect('/login');

        $this->assertModelExists($event);
    }
}
