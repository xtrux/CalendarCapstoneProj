<?php

namespace App\Http\Controllers;

// use App\Models\Availability;
use App\Models\Event;
use App\Models\Group;
use App\Models\GroupMember;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
// use Illuminate\Validation\ValidationException;

class EventController extends Controller
{
    public function store(Request $request, Group $group): RedirectResponse|JsonResponse
    {
        $user = auth()->user();

        $isMember = GroupMember::where('group_id', $group->id)
            ->where('user_id', $user->id)
            ->exists();

        if (! $isMember) {
            abort(403, 'You are not a member of this group.');
        }

        $validated = $request->validate([
            'event_date' => 'required|date_format:Y-m-d|after_or_equal:today|before:2101-01-01',
            'event_name' => 'required|string|max:100',
            'event_description' => 'nullable|string|max:1000',
        ]);

      
        // $busyCount = Availability::where('group_id', $group->id)
        //     ->whereDate('date', $validated['event_date'])
        //     ->count();

        // if ($busyCount > 0) {
        //     throw ValidationException::withMessages([
        //         'event_date' => 'Not everyone in the group is free on that day.',
        //     ]);
        // }

        $event = Event::create([
            'group_id' => $group->id,
            'created_by_user_id' => $user->id,
            'name' => $validated['event_name'],
            'description' => $validated['event_description'] ?? '', 
            'date' => $validated['event_date'],
        ]);

        if ($request->expectsJson()) {
            return response()->json($event, 201);
        }

        return redirect("/group/{$group->id}/calendar?date={$validated['event_date']}");
    }
 
    public function destroy(Request $request, Group $group, Event $event): RedirectResponse|JsonResponse
    {
        $user = auth()->user();

        $isMember = GroupMember::where('group_id', $group->id)
            ->where('user_id', $user->id)
            ->exists();

        $canDelete = $isMember
            && ($event->created_by_user_id == $user->id || $group->admin_user_id == $user->id);

        if (! $canDelete) {
            abort(403, 'Only the event creator or the group admin can delete this event.');
        }

        $event->delete();

        if ($request->expectsJson()) {
            return response()->json(['deleted' => true]);
        }

        return back();
    }
}