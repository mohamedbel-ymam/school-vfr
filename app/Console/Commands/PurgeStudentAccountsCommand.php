<?php

namespace App\Console\Commands;

use App\Models\User;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\Storage;

class PurgeStudentAccountsCommand extends Command
{
    protected $signature = 'students:purge
        {--dry-run : Affiche le nombre d\'étudiants et d\'enregistrements impactés sans rien supprimer}
        {--no-backup : Ne génère pas de sauvegarde JSON avant suppression}
        {--force : Exécute la suppression sans confirmation interactive (usage scripts/CI)}';

    protected $description = 'Vide proprement tous les comptes ayant uniquement le rôle student (sans toucher aux admin, teacher, parent ni aux degrees).';

    public function handle(): int
    {
        // Identify users having role 'student' (column OR Spatie), strictly excluding any privileged/other role
        $protectedRoles = ['superadmin', 'admin', 'teacher', 'parent'];

        $protectedIds = collect();
        if (Schema::hasTable('model_has_roles') && Schema::hasTable('roles')) {
            $protectedIds = DB::table('model_has_roles')
                ->join('roles', 'roles.id', '=', 'model_has_roles.role_id')
                ->where('model_has_roles.model_type', User::class)
                ->whereIn('roles.name', $protectedRoles)
                ->pluck('model_has_roles.model_id');
        }

        $spatieStudentIds = collect();
        if (Schema::hasTable('model_has_roles') && Schema::hasTable('roles')) {
            $spatieStudentIds = DB::table('model_has_roles')
                ->join('roles', 'roles.id', '=', 'model_has_roles.role_id')
                ->where('model_has_roles.model_type', User::class)
                ->where('roles.name', 'student')
                ->pluck('model_has_roles.model_id');
        }

        $studentQuery = User::query()
            ->where(function ($q) use ($spatieStudentIds) {
                $q->whereIn(DB::raw('LOWER(COALESCE(role, ""))'), ['student', 'eleve', 'élève']);
                if ($spatieStudentIds->isNotEmpty()) {
                    $q->orWhereIn('id', $spatieStudentIds->all());
                }
            })
            ->whereNotIn(DB::raw('LOWER(COALESCE(role, ""))'), $protectedRoles);

        if ($protectedIds->isNotEmpty()) {
            $studentQuery->whereNotIn('id', $protectedIds->all());
        }

        $students = $studentQuery->orderBy('id')->get();
        $studentIds = $students->pluck('id')->all();
        $count = count($studentIds);

        if ($count === 0) {
            $this->info('Aucun compte étudiant à supprimer (opération idempotente).');
            return self::SUCCESS;
        }

        $this->warn("=== Analyse de purge des comptes étudiants ===");
        $this->line("Comptes étudiants ciblés : {$count}");
        $this->line("Comptes protégés conservés (admin/superadmin/teacher/parent) : " . User::whereNotIn('id', $studentIds)->count());

        $impactedCounts = $this->collectImpactedCounts($studentIds);
        foreach ($impactedCounts as $table => $rows) {
            if ($rows > 0) {
                $this->line("  - {$table} : {$rows} ligne(s)");
            }
        }

        if ($this->option('dry-run')) {
            $this->info('[DRY-RUN] Aucune donnée n\'a été modifiée.');
            return self::SUCCESS;
        }

        if (!$this->option('force')) {
            if (!$this->confirm("Confirmez-vous la suppression définitive de {$count} compte(s) étudiant(s) ?")) {
                $this->info('Opération annulée.');
                return self::SUCCESS;
            }

            $typed = $this->ask('Tapez exactement "PURGE STUDENTS" pour confirmer');
            if (trim((string) $typed) !== 'PURGE STUDENTS') {
                $this->error('Confirmation incorrecte. Opération annulée.');
                return self::FAILURE;
            }
        }

        // Optional JSON snapshot backup before deletion
        if (!$this->option('no-backup')) {
            $backupPath = 'backups/students_purge_' . now()->format('Ymd_His') . '.json';
            $payload = [
                'purged_at' => now()->toIso8601String(),
                'count'     => $count,
                'students'  => $students->makeVisible(['email', 'phone', 'degree_id', 'group_id', 'student_parent_id'])->toArray(),
            ];
            Storage::disk('local')->put($backupPath, json_encode($payload, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE));
            $this->info("Sauvegarde JSON créée : storage/app/private/{$backupPath}");
        }

        DB::transaction(function () use ($studentIds) {
            // Detach polymorphic & pivot records that don't always cascade
            if (Schema::hasTable('group_user')) {
                DB::table('group_user')->whereIn('user_id', $studentIds)->delete();
            }
            if (Schema::hasTable('model_has_roles')) {
                DB::table('model_has_roles')
                    ->where('model_type', User::class)
                    ->whereIn('model_id', $studentIds)
                    ->delete();
            }
            if (Schema::hasTable('model_has_permissions')) {
                DB::table('model_has_permissions')
                    ->where('model_type', User::class)
                    ->whereIn('model_id', $studentIds)
                    ->delete();
            }
            if (Schema::hasTable('personal_access_tokens')) {
                DB::table('personal_access_tokens')
                    ->where('tokenable_type', User::class)
                    ->whereIn('tokenable_id', $studentIds)
                    ->delete();
            }
            if (Schema::hasTable('notifications')) {
                DB::table('notifications')
                    ->where('notifiable_type', User::class)
                    ->whereIn('notifiable_id', $studentIds)
                    ->delete();
            }
            if (Schema::hasTable('sessions')) {
                DB::table('sessions')->whereIn('user_id', $studentIds)->delete();
            }

            // Reset any whitelist links referencing purged students back to available
            if (Schema::hasTable('allowed_students')) {
                DB::table('allowed_students')
                    ->whereIn('claimed_by_user_id', $studentIds)
                    ->update([
                        'status'             => 'available',
                        'claimed_by_user_id' => null,
                        'consumed_at'        => null,
                    ]);
            }

            // Clean child student tables explicitly in case FK constraints vary across environments
            $studentFkTables = [
                'attendance_records'  => 'student_id',
                'attendance_stats'    => 'student_id',
                'grades'              => 'student_id',
                'student_ratings'     => 'student_id',
                'test_assignments'    => 'student_id',
                'test_attempts'       => 'student_id',
                'lab_submissions'     => 'student_id',
                'info_submissions'    => 'student_id',
                'experiment_attempts' => 'user_id',
            ];

            foreach ($studentFkTables as $table => $column) {
                if (Schema::hasTable($table) && Schema::hasColumn($table, $column)) {
                    DB::table($table)->whereIn($column, $studentIds)->delete();
                }
            }

            // Finally delete ONLY the student user records (degrees, admins, teachers, parents untouched)
            User::whereIn('id', $studentIds)->delete();
        });

        $this->info("Purge terminée avec succès : {$count} compte(s) étudiant(s) supprimé(s). Les admins, enseignants, parents et niveaux (degrees) sont intacts.");
        return self::SUCCESS;
    }

    /**
     * @param  array<int, int>  $studentIds
     * @return array<string, int>
     */
    private function collectImpactedCounts(array $studentIds): array
    {
        $map = [
            'group_user'          => 'user_id',
            'grades'              => 'student_id',
            'attendance_records'  => 'student_id',
            'attendance_stats'    => 'student_id',
            'student_ratings'     => 'student_id',
            'test_assignments'    => 'student_id',
            'test_attempts'       => 'student_id',
            'lab_submissions'     => 'student_id',
            'info_submissions'    => 'student_id',
        ];

        $out = [];
        foreach ($map as $table => $col) {
            if (Schema::hasTable($table) && Schema::hasColumn($table, $col)) {
                $out[$table] = (int) DB::table($table)->whereIn($col, $studentIds)->count();
            }
        }

        return $out;
    }
}
