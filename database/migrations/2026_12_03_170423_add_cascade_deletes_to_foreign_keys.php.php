<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * The cascadeOnDelete() rules were added to the original migrations after
 * they had already run on the droplet, so the live database never got them.
 * This rebuilds every foreign key with cascade, so deleting a group or a
 * user also deletes their members, availability and events.
 */
return new class extends Migration
{
    // table => foreign key columns and the table each one points to
    /** @var array<string, array<string, string>> table => [column => parent table] */
    private array $keys = [
        'groups' => ['admin_user_id' => 'users'],
        'group_members' => ['group_id' => 'groups', 'user_id' => 'users'],
        'availability' => ['group_id' => 'groups', 'user_id' => 'users'],
        'events' => ['group_id' => 'groups', 'created_by_user_id' => 'users'],
    ];

    public function up(): void
    {
        foreach ($this->keys as $table => $columns) {
            Schema::table($table, function (Blueprint $blueprint) use ($columns) {
                foreach ($columns as $column => $parent) {
                    $blueprint->dropForeign([$column]);
                    $blueprint->foreign($column)->references('id')->on($parent)->cascadeOnDelete();
                }
            });
        }
    }

    public function down(): void
    {
        // Nothing to undo: the original migrations already describe these keys.
    }
};
