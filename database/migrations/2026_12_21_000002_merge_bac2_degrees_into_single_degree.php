<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('groups') && Schema::hasColumn('groups', 'max_capacity')) {
            Schema::table('groups', function (Blueprint $table) {
                $table->unsignedSmallInteger('max_capacity')->nullable()->default(null)->change();
            });
        }

        if (!Schema::hasTable('degrees')) {
            return;
        }

        DB::transaction(function () {
            $now = now();

            // 1. Ensure single canonical "2ème Année Bac" degree (`slug = 'bac2'`)
            $canonical = DB::table('degrees')->where('slug', 'bac2')->first();

            if (!$canonical) {
                $payload = [
                    'slug'        => 'bac2',
                    'name'        => '2ème Année Bac',
                    'description' => 'Cycle Secondaire — 2ème Année Bac',
                    'created_at'  => $now,
                    'updated_at'  => $now,
                ];
                if (Schema::hasColumn('degrees', 'position')) {
                    $maxPos = (int) (DB::table('degrees')->max('position') ?? 0);
                    $payload['position'] = $maxPos > 0 ? min(5, $maxPos + 1) : 5;
                }
                $bac2Id = DB::table('degrees')->insertGetId($payload);
            } else {
                $bac2Id = (int) $canonical->id;
                DB::table('degrees')
                    ->where('id', $bac2Id)
                    ->update([
                        'name'       => '2ème Année Bac',
                        'updated_at' => $now,
                    ]);
            }

            // 2. Find legacy split Bac 2 degrees (`bac2-gr1`, `bac2-gr2`, or name containing Groupe 1/2)
            $legacyDegrees = DB::table('degrees')
                ->where('id', '!=', $bac2Id)
                ->where(function ($q) {
                    $q->whereIn('slug', ['bac2-gr1', 'bac2-gr2'])
                        ->orWhere(function ($sub) {
                            $sub->whereRaw('LOWER(name) LIKE ?', ['%2%bac%'])
                                ->where(function ($g) {
                                    $g->whereRaw('LOWER(name) LIKE ?', ['%groupe 1%'])
                                        ->orWhereRaw('LOWER(name) LIKE ?', ['%groupe 2%'])
                                        ->orWhereRaw('LOWER(name) LIKE ?', ['%gr1%'])
                                        ->orWhereRaw('LOWER(name) LIKE ?', ['%gr2%']);
                                });
                        });
                })
                ->get();

            if ($legacyDegrees->isEmpty()) {
                return;
            }

            $legacyIds = $legacyDegrees->pluck('id')->map(fn ($id) => (int) $id)->all();

            // 3. Preserve existing Groupe 1 / Groupe 2 student & timetable split privately inside `groups`
            foreach ($legacyDegrees as $legacy) {
                $legacyId = (int) $legacy->id;
                $slugLower = strtolower((string) ($legacy->slug ?? ''));
                $nameLower = strtolower((string) ($legacy->name ?? ''));

                $groupNumber = (str_contains($slugLower, 'gr2') || str_contains($nameLower, 'groupe 2') || str_contains($nameLower, 'gr2'))
                    ? 2
                    : 1;

                $hasUsers = Schema::hasTable('users') && Schema::hasColumn('users', 'degree_id')
                    ? DB::table('users')->where('degree_id', $legacyId)->exists()
                    : false;

                $hasTimetables = Schema::hasTable('timetables') && Schema::hasColumn('timetables', 'degree_id')
                    ? DB::table('timetables')->where('degree_id', $legacyId)->exists()
                    : false;

                $privateGroupId = null;
                if (($hasUsers || $hasTimetables) && Schema::hasTable('groups')) {
                    $groupSlug = "bac2-groupe-{$groupNumber}";
                    $existingGroup = DB::table('groups')->where('slug', $groupSlug)->first();
                    if ($existingGroup) {
                        $privateGroupId = (int) $existingGroup->id;
                        DB::table('groups')
                            ->where('id', $privateGroupId)
                            ->update(['degree_id' => $bac2Id, 'updated_at' => $now]);
                    } else {
                        $groupInsert = [
                            'degree_id'   => $bac2Id,
                            'name'        => "Groupe {$groupNumber}",
                            'slug'        => $groupSlug,
                            'description' => "Groupe confidentiel administrateur — 2ème Année Bac",
                            'created_at'  => $now,
                            'updated_at'  => $now,
                        ];
                        if (Schema::hasColumn('groups', 'max_capacity')) {
                            $groupInsert['max_capacity'] = null;
                        }
                        $privateGroupId = DB::table('groups')->insertGetId($groupInsert);
                    }
                }

                // Migrate users from legacy degree -> canonical `bac2` + attach to private group
                if ($hasUsers) {
                    $userRows = DB::table('users')
                        ->where('degree_id', $legacyId)
                        ->get(['id', 'role', 'group_id']);

                    foreach ($userRows as $u) {
                        $updateUser = ['degree_id' => $bac2Id];
                        if ($privateGroupId && empty($u->group_id) && strtolower((string) $u->role) === 'student') {
                            $updateUser['group_id'] = $privateGroupId;
                        }
                        DB::table('users')->where('id', $u->id)->update($updateUser);

                        if ($privateGroupId && strtolower((string) $u->role) === 'student' && Schema::hasTable('group_user')) {
                            $existsPivot = DB::table('group_user')
                                ->where('group_id', $privateGroupId)
                                ->where('user_id', $u->id)
                                ->exists();
                            if (!$existsPivot) {
                                DB::table('group_user')->insert([
                                    'group_id'   => $privateGroupId,
                                    'user_id'    => $u->id,
                                    'role'       => 'student',
                                    'created_at' => $now,
                                    'updated_at' => $now,
                                ]);
                            }
                        }
                    }
                }

                // Migrate timetables from legacy degree -> canonical `bac2` + preserve group_id
                if ($hasTimetables) {
                    if ($privateGroupId && Schema::hasColumn('timetables', 'group_id')) {
                        DB::table('timetables')
                            ->where('degree_id', $legacyId)
                            ->whereNull('group_id')
                            ->update([
                                'degree_id' => $bac2Id,
                                'group_id'  => $privateGroupId,
                            ]);
                    }
                    DB::table('timetables')
                        ->where('degree_id', $legacyId)
                        ->update(['degree_id' => $bac2Id]);
                }
            }

            // 4. Reassign ALL remaining degree_id / class_id references safely to canonical `bac2`
            $standardDegreeTables = [
                ['groups', 'degree_id'],
                ['grades', 'degree_id'],
                ['homeworks', 'degree_id'],
                ['documents', 'degree_id'],
                ['monthly_subject_plans', 'degree_id'],
                ['attendance_sessions', 'degree_id'],
                ['tests', 'degree_id'],
                ['lab_assignments', 'class_id'],
                ['info_lessons', 'class_id'],
                ['allowed_students', 'degree_id'],
                ['info_session_enrollments', 'degree_id'],
                ['registration_applications', 'degree_id'],
                ['eligible_student_whitelists', 'degree_id'],
                ['waiting_lists', 'degree_id'],
            ];

            foreach ($standardDegreeTables as [$table, $col]) {
                if (Schema::hasTable($table) && Schema::hasColumn($table, $col)) {
                    DB::table($table)
                        ->whereIn($col, $legacyIds)
                        ->update([$col => $bac2Id]);
                }
            }

            // Deduplicate unique-constrained academy access tables before updating degree_id
            foreach (['academy_session_access', 'academy_help_access'] as $accessTable) {
                if (!Schema::hasTable($accessTable) || !Schema::hasColumn($accessTable, 'degree_id')) {
                    continue;
                }
                $rows = DB::table($accessTable)->whereIn('degree_id', $legacyIds)->get();
                foreach ($rows as $row) {
                    $conflict = DB::table($accessTable)
                        ->where('degree_id', $bac2Id)
                        ->where('academy_session_id', $row->academy_session_id ?? null)
                        ->when(
                            Schema::hasColumn($accessTable, 'academy_session_task_id'),
                            fn ($q) => $q->where('academy_session_task_id', $row->academy_session_task_id ?? null)
                        )
                        ->exists();

                    if ($conflict) {
                        DB::table($accessTable)->where('id', $row->id)->delete();
                    } else {
                        DB::table($accessTable)->where('id', $row->id)->update(['degree_id' => $bac2Id]);
                    }
                }
            }

            // 5. Remove legacy split degree rows so only "2ème Année Bac" is exposed globally
            DB::table('degrees')->whereIn('id', $legacyIds)->delete();
        });
    }

    public function down(): void
    {
        // Non-destructive: keeping canonical `bac2` degree preserves merged student integrity.
    }
};
