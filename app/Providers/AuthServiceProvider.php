<?php

namespace App\Providers;

use App\Models\AttendanceSession;
use App\Models\Document;
use App\Models\Grade;
use App\Models\Homework;
use App\Models\InfoExercise;
use App\Models\InfoLesson;
use App\Models\InfoSubmission;
use App\Models\LabAssignment;
use App\Models\LabExperiment;
use App\Models\LabSubmission;
use App\Models\StudentRating;
use App\Models\Test;
use App\Models\User;
use App\Policies\AttendanceSessionPolicy;
use App\Policies\DocumentPolicy;
use App\Policies\GradePolicy;
use App\Policies\HomeworkPolicy;
use App\Policies\InfoExercisePolicy;
use App\Policies\InfoLessonPolicy;
use App\Policies\InfoSubmissionPolicy;
use App\Policies\LabAssignmentPolicy;
use App\Policies\LabExperimentPolicy;
use App\Policies\LabSubmissionPolicy;
use App\Policies\StudentRatingPolicy;
use App\Policies\TestPolicy;
use Illuminate\Foundation\Support\Providers\AuthServiceProvider as ServiceProvider;
use Illuminate\Support\Facades\Gate;

class AuthServiceProvider extends ServiceProvider
{
    protected $policies = [
        Grade::class             => GradePolicy::class,
        Test::class              => TestPolicy::class,
        Document::class          => DocumentPolicy::class,
        Homework::class          => HomeworkPolicy::class,
        AttendanceSession::class => AttendanceSessionPolicy::class,
        StudentRating::class     => StudentRatingPolicy::class,
        LabExperiment::class     => LabExperimentPolicy::class,
        LabAssignment::class     => LabAssignmentPolicy::class,
        LabSubmission::class     => LabSubmissionPolicy::class,
        InfoLesson::class        => InfoLessonPolicy::class,
        InfoExercise::class      => InfoExercisePolicy::class,
        InfoSubmission::class    => InfoSubmissionPolicy::class,
    ];

    public function boot(): void
    {
        $this->registerPolicies();

        Gate::define('isAdmin', fn (User $user) => $user->isAdminOrSuperAdmin());
        Gate::define('admin', fn (User $user) => $user->isAdminOrSuperAdmin());
        Gate::define('manage timetables', fn (User $user) => $user->isAdminOrSuperAdmin());
    }
}
