<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Add missing foreign-key & composite indexes across core school tables
     * to accelerate RBAC-scoped listings, leaderboards, timetables, and attendance queries.
     */
    public function up(): void
    {
        // users: role + degree lookups, avatar moderation queue, parent-child scoping
        $this->addIndexIfMissing('users', ['role'], 'idx_users_role');
        $this->addIndexIfMissing('users', ['role', 'degree_id'], 'idx_users_role_degree');
        $this->addIndexIfMissing('users', ['role', 'degree_id', 'lastname', 'firstname'], 'idx_users_roster');
        $this->addIndexIfMissing('users', ['role', 'avatar_status'], 'idx_users_role_avatar_status');
        $this->addIndexIfMissing('users', ['student_parent_id'], 'idx_users_student_parent_id');
        $this->addIndexIfMissing('users', ['degree_id'], 'idx_users_degree_id');
        $this->addIndexIfMissing('users', ['subject_id'], 'idx_users_subject_id');
        $this->addIndexIfMissing('users', ['group_id'], 'idx_users_group_id');

        // group_user: pivot role filtering
        $this->addIndexIfMissing('group_user', ['group_id', 'role'], 'idx_group_user_group_role');
        $this->addIndexIfMissing('group_user', ['user_id', 'role'], 'idx_group_user_user_role');

        // timetables: degree/day/time, teacher/day/time, group visibility, week_start
        $this->addIndexIfMissing('timetables', ['degree_id', 'day_of_week', 'start_time'], 'idx_tt_degree_day_start');
        $this->addIndexIfMissing('timetables', ['degree_id', 'group_id', 'day_of_week'], 'idx_tt_degree_group_day');
        $this->addIndexIfMissing('timetables', ['teacher_id', 'day_of_week', 'start_time'], 'idx_tt_teacher_day_start');
        $this->addIndexIfMissing('timetables', ['week_start'], 'idx_tt_week_start');

        // monthly_subject_plans: degree+date range & teacher+date range
        $this->addIndexIfMissing('monthly_subject_plans', ['degree_id', 'plan_date', 'start_time'], 'idx_msp_degree_date_start');
        $this->addIndexIfMissing('monthly_subject_plans', ['teacher_id', 'plan_date'], 'idx_msp_teacher_date');

        // documents & homeworks: degree/teacher listing + due date filter
        $this->addIndexIfMissing('documents', ['degree_id', 'id'], 'idx_docs_degree_id');
        $this->addIndexIfMissing('documents', ['teacher_id', 'id'], 'idx_docs_teacher_id');
        $this->addIndexIfMissing('homeworks', ['degree_id', 'id'], 'idx_hw_degree_id');
        $this->addIndexIfMissing('homeworks', ['teacher_id', 'id'], 'idx_hw_teacher_id');
        $this->addIndexIfMissing('homeworks', ['due_at'], 'idx_hw_due_at');

        // grades: student/term/graded_at, student/subject/term, teacher/term, entered_by leaderboard
        $this->addIndexIfMissing('grades', ['student_id', 'term', 'graded_at'], 'idx_grades_student_term_date');
        $this->addIndexIfMissing('grades', ['student_id', 'subject_id', 'term'], 'idx_grades_student_subj_term');
        $this->addIndexIfMissing('grades', ['teacher_id', 'term', 'graded_at'], 'idx_grades_teacher_term_date');
        $this->addIndexIfMissing('grades', ['entered_by', 'student_id', 'term', 'subject_id'], 'idx_grades_entered_leaderboard');
        $this->addIndexIfMissing('grades', ['subject_id', 'term'], 'idx_grades_subject_term');

        // student_ratings: teacher & admin dashboards + leaderboards
        $this->addIndexIfMissing('student_ratings', ['rater_role', 'rater_id', 'rated_at', 'id'], 'idx_ratings_rater_date');
        $this->addIndexIfMissing('student_ratings', ['rater_role', 'rater_id', 'term', 'period'], 'idx_ratings_rater_term_period');
        $this->addIndexIfMissing('student_ratings', ['term', 'period', 'student_id'], 'idx_ratings_term_period_student');

        // attendance_sessions & attendance_records & attendance_stats
        $this->addIndexIfMissing('attendance_sessions', ['degree_id', 'session_date', 'start_time', 'subject_id'], 'idx_att_sess_effective_lookup');
        $this->addIndexIfMissing('attendance_sessions', ['teacher_id', 'session_date'], 'idx_att_sess_teacher_date');
        $this->addIndexIfMissing('attendance_records', ['attendance_session_id', 'status'], 'idx_att_rec_session_status');
        $this->addIndexIfMissing('attendance_records', ['date', 'status'], 'idx_att_rec_date_status');
        $this->addIndexIfMissing('attendance_stats', ['scope', 'period_key', 'absences'], 'idx_att_stats_scope_period_abs');

        // tests, questions, attempts
        $this->addIndexIfMissing('tests', ['teacher_id', 'created_at'], 'idx_tests_teacher_created');
        $this->addIndexIfMissing('tests', ['is_active', 'created_at'], 'idx_tests_active_created');
        $this->addIndexIfMissing('test_questions', ['test_id', 'order'], 'idx_test_q_test_order');
        $this->addIndexIfMissing('test_attempts', ['test_id', 'student_id', 'is_valid'], 'idx_test_att_test_student_valid');
        $this->addIndexIfMissing('test_attempts', ['test_id', 'attempt_number'], 'idx_test_att_test_num');

        // boursiers, contributions, disbursements
        $this->addIndexIfMissing('contributions', ['user_id', 'created_at'], 'idx_contrib_user_created');
        $this->addIndexIfMissing('scholarship_disbursements', ['boursier_profile_id', 'paid_at'], 'idx_disb_profile_paid');

        // notifications & experiments
        $this->addIndexIfMissing('notifications', ['notifiable_type', 'notifiable_id', 'created_at'], 'idx_notif_notifiable_created');
        $this->addIndexIfMissing('experiments', ['is_public', 'subject', 'id'], 'idx_exp_public_subject');
    }

    public function down(): void
    {
        $drops = [
            'users'                     => ['idx_users_role', 'idx_users_role_degree', 'idx_users_roster', 'idx_users_role_avatar_status', 'idx_users_student_parent_id', 'idx_users_degree_id', 'idx_users_subject_id', 'idx_users_group_id'],
            'group_user'                => ['idx_group_user_group_role', 'idx_group_user_user_role'],
            'timetables'                => ['idx_tt_degree_day_start', 'idx_tt_degree_group_day', 'idx_tt_teacher_day_start', 'idx_tt_week_start'],
            'monthly_subject_plans'     => ['idx_msp_degree_date_start', 'idx_msp_teacher_date'],
            'documents'                 => ['idx_docs_degree_id', 'idx_docs_teacher_id'],
            'homeworks'                 => ['idx_hw_degree_id', 'idx_hw_teacher_id', 'idx_hw_due_at'],
            'grades'                    => ['idx_grades_student_term_date', 'idx_grades_student_subj_term', 'idx_grades_teacher_term_date', 'idx_grades_entered_leaderboard', 'idx_grades_subject_term'],
            'student_ratings'           => ['idx_ratings_rater_date', 'idx_ratings_rater_term_period', 'idx_ratings_term_period_student'],
            'attendance_sessions'       => ['idx_att_sess_effective_lookup', 'idx_att_sess_teacher_date'],
            'attendance_records'        => ['idx_att_rec_session_status', 'idx_att_rec_date_status'],
            'attendance_stats'          => ['idx_att_stats_scope_period_abs'],
            'tests'                     => ['idx_tests_teacher_created', 'idx_tests_active_created'],
            'test_questions'            => ['idx_test_q_test_order'],
            'test_attempts'             => ['idx_test_att_test_student_valid', 'idx_test_att_test_num'],
            'contributions'             => ['idx_contrib_user_created'],
            'scholarship_disbursements' => ['idx_disb_profile_paid'],
            'notifications'             => ['idx_notif_notifiable_created'],
            'experiments'               => ['idx_exp_public_subject'],
        ];

        foreach ($drops as $table => $indexes) {
            if (!Schema::hasTable($table)) {
                continue;
            }
            foreach ($indexes as $indexName) {
                $this->dropIndexIfExists($table, $indexName);
            }
        }
    }

    private function addIndexIfMissing(string $table, array $columns, string $indexName): void
    {
        if (!Schema::hasTable($table)) {
            return;
        }
        foreach ($columns as $col) {
            if (!Schema::hasColumn($table, $col)) {
                return;
            }
        }
        if ($this->indexExists($table, $indexName)) {
            return;
        }

        try {
            Schema::table($table, function (Blueprint $blueprint) use ($columns, $indexName) {
                $blueprint->index($columns, $indexName);
            });
        } catch (\Throwable $e) {
            // Gracefully ignore duplicate index name collisions across environments
        }
    }

    private function dropIndexIfExists(string $table, string $indexName): void
    {
        if (!$this->indexExists($table, $indexName)) {
            return;
        }

        try {
            Schema::table($table, function (Blueprint $blueprint) use ($indexName) {
                $blueprint->dropIndex($indexName);
            });
        } catch (\Throwable $e) {
            // Ignore if index is bound to a foreign key constraint
        }
    }

    private function indexExists(string $table, string $indexName): bool
    {
        $driver = DB::getDriverName();

        if ($driver === 'mysql' || $driver === 'mariadb') {
            $rows = DB::select(
                'SELECT 1 FROM information_schema.statistics WHERE table_schema = DATABASE() AND table_name = ? AND index_name = ? LIMIT 1',
                [$table, $indexName]
            );
            return !empty($rows);
        }

        if ($driver === 'sqlite') {
            $rows = DB::select(
                "SELECT 1 FROM sqlite_master WHERE type = 'index' AND tbl_name = ? AND name = ? LIMIT 1",
                [$table, $indexName]
            );
            return !empty($rows);
        }

        return false;
    }
};
