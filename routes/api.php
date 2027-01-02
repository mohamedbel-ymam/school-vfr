<?php

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
use Laravel\Sanctum\Http\Middleware\EnsureFrontendRequestsAreStateful;

use App\Http\Controllers\AccountController;
use App\Http\Controllers\AuthController;
use App\Http\Controllers\Auth\MeController;
use App\Http\Controllers\DocumentController;
use App\Http\Controllers\EventController as PublicEventController;
use App\Http\Controllers\HomeworkController;
use App\Http\Controllers\ParentApiController;
use App\Http\Controllers\TimetableController;
use App\Http\Controllers\WaitingListController;

use App\Http\Controllers\Admin\AdminNotificationController;
use App\Http\Controllers\Admin\AdminUserController;
use App\Http\Controllers\Admin\AdminUserCrudController;
use App\Http\Controllers\Admin\BoursierController;
use App\Http\Controllers\Admin\DegreeController;
use App\Http\Controllers\Admin\DisbursementController;
use App\Http\Controllers\Admin\EventController as AdminEventController;
use App\Http\Controllers\Admin\GroupController;
use App\Http\Controllers\Admin\MonthlySubjectPlanController;
use App\Http\Controllers\Admin\NotificationBroadcastController;
use App\Http\Controllers\Admin\RoomController;
use App\Http\Controllers\Admin\SubjectController;
use App\Http\Controllers\Admin\TestAdminController;
use App\Http\Controllers\Admin\UserController;

use App\Http\Controllers\Api\Admin\AdminRatingController;
use App\Http\Controllers\Api\Admin\AttendanceAdminController;
use App\Http\Controllers\Api\Admin\AvatarReviewController;
use App\Http\Controllers\Api\Admin\DegreeGradesLeaderboardController;
use App\Http\Controllers\Api\Admin\DegreeRatingsLeaderboardController;
use App\Http\Controllers\Api\Dashboard\AdminDashboardSummaryController;
use App\Http\Controllers\Api\Dashboard\ParentDashboardSummaryController;
use App\Http\Controllers\Api\Dashboard\StudentDashboardSummaryController;
use App\Http\Controllers\Api\Dashboard\TeacherDashboardSummaryController;
use App\Http\Controllers\Api\AttendanceReadController;
use App\Http\Controllers\Api\Academy\AcademyHelpController;
use App\Http\Controllers\Api\Academy\AcademyLiveController;
use App\Http\Controllers\Api\Academy\AcademyStudentController;
use App\Http\Controllers\Api\Academy\AcademyTeacherController;
use App\Http\Controllers\Api\GradeController;
use App\Http\Controllers\Api\Info\InfoAccessController;
use App\Http\Controllers\Api\Info\InfoLanguageController;
use App\Http\Controllers\Api\Info\InfoLessonController;
use App\Http\Controllers\Api\Info\InfoSubmissionController;
use App\Http\Controllers\Api\StudentDeploy\PublicStudentDeployController;
use App\Http\Controllers\Api\StudentDeploy\StudentDeployController;
use App\Http\Controllers\Api\StudentDeploy\TeacherStudentDeployController;
use App\Http\Controllers\Api\InfoSession\AdminInfoSessionController;
use App\Http\Controllers\Api\InfoSession\PublicInfoSessionController;
use App\Http\Controllers\Api\LabAttemptController;
use App\Http\Controllers\Api\Lab\ElabAccessSettingsController;
use App\Http\Controllers\Api\Lab\ElabFormulaScanController;
use App\Http\Controllers\Api\Lab\LabExperimentController;
use App\Http\Controllers\Api\Lab\ParentLabController;
use App\Http\Controllers\Api\Lab\StudentLabController;
use App\Http\Controllers\Api\Lab\TeacherLabAssignmentController;
use App\Http\Controllers\Api\NotificationController;
use App\Http\Controllers\Api\PushSubscriptionController;
use App\Http\Controllers\Api\Parent\ChildGradesController;
use App\Http\Controllers\Api\Parent\ChildRatingsController;
use App\Http\Controllers\Api\PublicLabExperimentController;
use App\Http\Controllers\Api\SmartScanController;
use App\Http\Controllers\Api\Registration\AdminRegistrationController;
use App\Http\Controllers\Api\Registration\PublicRegistrationController;
use App\Http\Controllers\Api\Student\MyAvatarController;
use App\Http\Controllers\Api\Student\MyGradesController;
use App\Http\Controllers\Api\Student\MyRatingsController;
use App\Http\Controllers\Api\Teacher\AttendanceTeacherController;
use App\Http\Controllers\Api\Teacher\TeacherDegreeController;
use App\Http\Controllers\Api\Teacher\TeacherDegreeRatingsLeaderboardController;

use App\Http\Controllers\Attendance\AttendanceSheetController;
use App\Http\Controllers\Attendance\ScanProcessingController;
use App\Http\Controllers\Boursier\ContributionController;
use App\Http\Controllers\Boursier\SelfController;
use App\Http\Controllers\Role\MonthlyPlanViewController;
use App\Http\Controllers\Student\TestFlowController;
use App\Http\Controllers\Teacher\TeacherDegreeGradesLeaderboardController;
use App\Http\Controllers\Teacher\TeacherRatingController;
use App\Http\Controllers\Teacher\TeacherStudentController;
use App\Http\Controllers\Teacher\TestAssignmentController;
use App\Http\Controllers\Teacher\TestController;
use App\Http\Controllers\Teacher\TestMediaController;
use App\Http\Controllers\Teacher\TestQuestionController;
use App\Services\DegreeResolver;

/*
|--------------------------------------------------------------------------
| Public Authentication Endpoints
|--------------------------------------------------------------------------
*/
Route::post('/connexion', [AuthController::class, 'login'])
    ->name('login')
    ->middleware(['api', 'throttle:auth-login']);

Route::post('/login', [AuthController::class, 'login'])
    ->middleware(['api', 'throttle:auth-login']);

/*
|--------------------------------------------------------------------------
| Public Read Endpoints (Rate-Limited)
|--------------------------------------------------------------------------
*/
Route::get('/degrees', [DegreeController::class, 'index'])
    ->middleware(['api', 'throttle:public-read']);

Route::prefix('evenements')
    ->middleware(['api', 'throttle:public-read'])
    ->group(function () {
        Route::get('/',        [PublicEventController::class, 'index']);
        Route::get('/{event}', [PublicEventController::class, 'show']);
    });

Route::get('/waiting-list', [WaitingListController::class, 'publicList'])
    ->middleware(['api', 'throttle:public-read']);

// Public Online Registration Portal (Time-windowed, Whitelist-aware, Rate-limited)
Route::prefix('public/registration')->middleware('api')->group(function () {
    Route::get('/status', [PublicRegistrationController::class, 'status'])
        ->middleware('throttle:public-read');
    Route::post('/verify-eligibility', [PublicRegistrationController::class, 'verifyEligibility'])
        ->middleware('throttle:15,5,reg-verify');
    Route::post('/apply', [PublicRegistrationController::class, 'apply'])
        ->middleware('throttle:5,10,reg-apply');
    Route::post('/track', [PublicRegistrationController::class, 'track'])
        ->middleware('throttle:15,5,reg-track');
});

// Public "Séance d'informatique" Enrollment Portal (60s Rolling Code + Private Whitelist, zero whitelist exposure)
Route::prefix('public/info-sessions')->middleware('api')->group(function () {
    Route::get('/meta', [PublicInfoSessionController::class, 'meta'])
        ->middleware('throttle:public-read');
    Route::post('/verify-code', [PublicInfoSessionController::class, 'verifyCode'])
        ->middleware('throttle:info-code-verify');
    Route::post('/register', [PublicInfoSessionController::class, 'register'])
        ->middleware('throttle:info-code-submit');
    Route::post('/cron/dispatch-sms', [PublicInfoSessionController::class, 'cronDispatch'])
        ->middleware('throttle:public-write');
});

Route::prefix('lab')
    ->middleware(['api', 'throttle:public-read'])
    ->group(function () {
        Route::get('/experiments',        [PublicLabExperimentController::class, 'index']);
        Route::get('/experiments/{slug}', [PublicLabExperimentController::class, 'show']);
    });

Route::prefix('lab')
    ->middleware(['api', 'throttle:public-write'])
    ->group(function () {
        Route::post('/experiments/{experiment}/attempts', [LabAttemptController::class, 'start']);
        Route::get('/attempts/{attempt}',                 [LabAttemptController::class, 'show']);
        Route::patch('/attempts/{attempt}/state',         [LabAttemptController::class, 'updateState']);
        Route::post('/attempts/{attempt}/answers',        [LabAttemptController::class, 'submitAnswer']);
    });

/*
|--------------------------------------------------------------------------
| Authenticated Endpoints (Sanctum SPA + Strict RBAC)
|--------------------------------------------------------------------------
*/
Route::middleware([EnsureFrontendRequestsAreStateful::class, 'auth:sanctum', 'throttle:api-auth'])->group(function () {
    // Current user & session
    Route::post('/deconnexion', [AuthController::class, 'logout'])->name('logout');
    Route::post('/déconnexion', [AuthController::class, 'logout']);

    Route::get('/me', MeController::class);
    Route::put('/me/password', [AccountController::class, 'updatePassword'])
        ->middleware('throttle:auth-sensitive');

    // Per-user notifications & Web Push (PWA) subscriptions
    Route::get('notifications',            [NotificationController::class, 'index']);
    Route::post('notifications/{id}/read', [NotificationController::class, 'markRead']);
    Route::post('notifications/read-all',  [NotificationController::class, 'markAllRead']);

    Route::prefix('push')->group(function () {
        Route::get('vapid-public-key', [PushSubscriptionController::class, 'vapidPublicKey']);
        Route::post('subscribe',       [PushSubscriptionController::class, 'subscribe']);
        Route::delete('unsubscribe',   [PushSubscriptionController::class, 'unsubscribe']);
    });

    // Shared authenticated E-Lab access status & catalog (blocked for students when restricted by admin)
    Route::get('elab/access', [ElabAccessSettingsController::class, 'status']);
    Route::prefix('elab')->middleware('elab.student_access')->group(function () {
        Route::get('experiments',                   [LabExperimentController::class, 'index']);
        Route::get('experiments/{experiment:slug}', [LabExperimentController::class, 'show']);
        Route::get('formula-scan/quota',            [ElabFormulaScanController::class, 'quota']);
        Route::post('formula-scan',                 [ElabFormulaScanController::class, 'scan'])
            ->middleware('throttle:15,1,elab_formula_scan');
    });

    /* ------------- Admin / Superadmin Area ------------- */
    Route::middleware('role:admin|superadmin')
        ->prefix('admin')
        ->group(function () {
            Route::get('ping', fn () => response()->json(['ok' => true]));
            Route::get('dashboard/summary', AdminDashboardSummaryController::class);

            // Users CRUD (+ ?role=student|teacher|parent|admin)
            Route::post('users/bulk-gender', [UserController::class, 'bulkUpdateGender']);
            Route::apiResource('users', UserController::class);

            // Admin role helpers
            Route::get('admins',                [AdminUserController::class, 'index']);
            Route::get('admins/candidates',     [AdminUserController::class, 'candidates']);
            Route::post('admins/{user}/assign', [AdminUserController::class, 'assign']);
            Route::post('admins/{user}/revoke', [AdminUserController::class, 'revoke']);

            // Dedicated admin account CRUD
            Route::post('admin-users',        [AdminUserCrudController::class, 'store']);
            Route::put('admin-users/{user}',  [AdminUserCrudController::class, 'update']);

            // Paginated students listing
            Route::get('/students', function (Request $request, DegreeResolver $resolver) {
                $request->merge(['role' => 'student']);
                return app(UserController::class)->index($request, $resolver);
            });

            // Groups (Admin-only confidential organization)
            Route::apiResource('groups', GroupController::class);
            Route::post('groups/{group}/assign', [GroupController::class, 'assign']);
            Route::delete('groups/{group}/students/{student}', [GroupController::class, 'unassign']);

            // Student avatar review
            Route::get('avatars/pending',             [AvatarReviewController::class, 'pending']);
            Route::post('avatars/{student}/approve',  [AvatarReviewController::class, 'approve']);
            Route::post('avatars/{student}/reject',   [AvatarReviewController::class, 'reject']);
            Route::delete('avatars/{student}',        [AvatarReviewController::class, 'remove']);

            // Catalogs, grades & ratings
            Route::apiResource('degrees',  DegreeController::class);
            Route::apiResource('subjects', SubjectController::class);
            Route::apiResource('rooms',    RoomController::class)->only(['index', 'store', 'show', 'update', 'destroy']);
            Route::apiResource('grades',   GradeController::class);
            Route::get('degrees/{degree}/grades-leaderboard',  DegreeGradesLeaderboardController::class);

            Route::get('ratings',             [AdminRatingController::class, 'index']);
            Route::post('ratings',            [AdminRatingController::class, 'store']);
            Route::put('ratings/{rating}',    [AdminRatingController::class, 'update']);
            Route::patch('ratings/{rating}',  [AdminRatingController::class, 'update']);
            Route::delete('ratings/{rating}', [AdminRatingController::class, 'destroy']);
            Route::get('degrees/{degree}/ratings-leaderboard', DegreeRatingsLeaderboardController::class);

            // Timetables
            Route::get('timetables',                [TimetableController::class, 'index']);
            Route::get('timetables/week',           [TimetableController::class, 'week']);
            Route::post('timetables/duplicate-week',[TimetableController::class, 'duplicateWeek']);
            Route::post('timetables',               [TimetableController::class, 'store']);
            Route::put('timetables/{timetable}',    [TimetableController::class, 'update']);
            Route::delete('timetables/{timetable}', [TimetableController::class, 'destroy']);

            // Monthly plans
            Route::get('monthly-plans',           [MonthlySubjectPlanController::class, 'index']);
            Route::post('monthly-plans',          [MonthlySubjectPlanController::class, 'store']);
            Route::patch('monthly-plans/{plan}',  [MonthlySubjectPlanController::class, 'update']);
            Route::delete('monthly-plans/{plan}', [MonthlySubjectPlanController::class, 'destroy']);

            // Admin events
            Route::get('evenements',            [AdminEventController::class, 'index']);
            Route::post('evenements',           [AdminEventController::class, 'store']);
            Route::get('evenements/{event}',    [AdminEventController::class, 'show']);
            Route::put('evenements/{event}',    [AdminEventController::class, 'update']);
            Route::delete('evenements/{event}', [AdminEventController::class, 'destroy']);

            // Broadcast notifications
            Route::post('notifications/broadcast', [NotificationBroadcastController::class, 'store']);
            Route::get('notifications',            [AdminNotificationController::class, 'index']);
            Route::delete('notifications/{id}',    [AdminNotificationController::class, 'destroy']);

            // Documents & homeworks (admin)
            Route::get('documents',               [DocumentController::class, 'adminIndex']);
            Route::delete('documents/{document}', [DocumentController::class, 'destroy'])->whereNumber('document');

            Route::get('devoirs',               [HomeworkController::class, 'adminIndex']);
            Route::delete('devoirs/{homework}', [HomeworkController::class, 'destroy'])->whereNumber('homework');

            // Attendance (admin)
            Route::get('attendance/weekly',                 [AttendanceAdminController::class, 'weekly']);
            Route::get('attendance/monthly',                [AttendanceAdminController::class, 'monthly']);
            Route::put('attendance/record/{record}',        [AttendanceAdminController::class, 'updateStatus']);
            Route::get('attendance/export',                 [AttendanceAdminController::class, 'export']);
            Route::get('attendance/export-weekly-summary',  [AttendanceAdminController::class, 'exportWeeklySummary']);
            Route::post('attendance/backfill',              [AttendanceAdminController::class, 'backfill']);

            // Scanned paper sheet generation & OMR processing
            Route::get('attendance/weekly-sheet/pdf',  [AttendanceSheetController::class, 'generateWeeklyPdf']);
            Route::get('attendance/weekly-sheet/data', [AttendanceSheetController::class, 'getSheetData']);
            Route::post('attendance/upload-scan',      [ScanProcessingController::class, 'uploadScan'])
                ->middleware('throttle:20,1,attendance_scan');
            Route::post('attendance/confirm-scan',     [ScanProcessingController::class, 'confirmScan']);

            // Smart Scan (AI Vision multimodal scanner for Absences, Grades & Teacher Evaluations)
            Route::prefix('smart-scan')->group(function () {
                Route::get('context',             [SmartScanController::class, 'context']);
                Route::post('analyze',            [SmartScanController::class, 'analyze'])
                    ->middleware('throttle:smart-scan');
                Route::post('commit/absences',    [SmartScanController::class, 'commitAbsences']);
                Route::post('commit/grades',      [SmartScanController::class, 'commitGrades']);
                Route::post('commit/evaluations', [SmartScanController::class, 'commitEvaluations']);
            });

            // Boursiers
            Route::get('boursiers',                                      [BoursierController::class, 'index']);
            Route::post('boursiers',                                     [BoursierController::class, 'store']);
            Route::get('boursiers/{boursier}',                           [BoursierController::class, 'show']);
            Route::put('boursiers/{boursier}',                           [BoursierController::class, 'update']);
            Route::delete('boursiers/{boursier}',                        [BoursierController::class, 'destroy']);
            Route::post('boursiers/{boursier}/disbursements',            [DisbursementController::class, 'createOne']);
            Route::post('boursiers/{boursier}/disbursements/{disb}/pay', [DisbursementController::class, 'pay']);

            // Waiting list (fixed double /admin prefix)
            Route::post('waiting-list/upload',  [WaitingListController::class, 'upload']);
            Route::get('waiting-list',          [WaitingListController::class, 'index']);
            Route::delete('waiting-list/clear', [WaitingListController::class, 'clear']);

            // Admin tests overview (fixed double prefix & superadmin access)
            Route::prefix('tests')->group(function () {
                Route::get('/',                     [TestAdminController::class, 'index']);
                Route::get('/{test}',               [TestAdminController::class, 'show']);
                Route::get('/{test}/attempts',      [TestAdminController::class, 'attempts']);
                Route::delete('/attempts/{attempt}', [TestAdminController::class, 'invalidateAttempt']);
                Route::delete('/{test}',            [TestAdminController::class, 'destroy']);
            });

            // Admin E-Lab experiments management & student access gate
            Route::prefix('elab')->group(function () {
                Route::get('settings',                            [ElabAccessSettingsController::class, 'adminShow']);
                Route::patch('settings/student-access',           [ElabAccessSettingsController::class, 'toggleStudentAccess']);
                Route::get('experiments',                         [LabExperimentController::class, 'index']);
                Route::post('experiments',                        [LabExperimentController::class, 'store']);
                Route::put('experiments/{experiment}',            [LabExperimentController::class, 'update']);
                Route::patch('experiments/{experiment}/toggle',   [LabExperimentController::class, 'toggle']);
                Route::delete('experiments/{experiment}',         [LabExperimentController::class, 'destroy']);
            });

            // Admin Online Registration & Enrollment Manager
            Route::prefix('registrations')->group(function () {
                Route::get('periods',                                       [AdminRegistrationController::class, 'listPeriods']);
                Route::post('periods',                                      [AdminRegistrationController::class, 'storePeriod']);
                Route::put('periods/{period}',                              [AdminRegistrationController::class, 'updatePeriod']);
                Route::patch('periods/{period}/toggle',                     [AdminRegistrationController::class, 'togglePeriod']);
                Route::delete('periods/{period}',                           [AdminRegistrationController::class, 'destroyPeriod']);

                Route::get('periods/{period}/whitelist',                    [AdminRegistrationController::class, 'listWhitelist']);
                Route::post('periods/{period}/whitelist',                   [AdminRegistrationController::class, 'addWhitelist']);
                Route::delete('whitelist/{entry}',                          [AdminRegistrationController::class, 'deleteWhitelistEntry']);

                Route::get('applications',                                  [AdminRegistrationController::class, 'listApplications']);
                Route::get('applications/{application}',                    [AdminRegistrationController::class, 'showApplication']);
                Route::get('applications/{application}/documents/{index}',  [AdminRegistrationController::class, 'streamDocument'])
                    ->whereNumber('index');
                Route::post('applications/{application}/schedule-test',     [AdminRegistrationController::class, 'scheduleTest']);
                Route::post('applications/{application}/record-test',       [AdminRegistrationController::class, 'recordTestResult']);
                Route::post('applications/{application}/approve',           [AdminRegistrationController::class, 'approve']);
                Route::post('applications/{application}/reject',            [AdminRegistrationController::class, 'reject']);
            });

            // Admin Séances d'Informatique: 60s Rolling Code, Private Whitelist, Validation, Groups of 12 & SMS
            Route::prefix('info-sessions')->group(function () {
                // Rolling 60s code
                Route::get('code',                  [AdminInfoSessionController::class, 'currentCode']);
                Route::post('code/rotate',          [AdminInfoSessionController::class, 'rotateCode']);
                Route::post('code/{code}/revoke',   [AdminInfoSessionController::class, 'revokeCode']);

                // Private whitelist (allowed_students)
                Route::get('whitelist',                     [AdminInfoSessionController::class, 'listWhitelist']);
                Route::post('whitelist',                    [AdminInfoSessionController::class, 'storeWhitelist']);
                Route::delete('whitelist/{allowedStudent}', [AdminInfoSessionController::class, 'destroyWhitelist']);

                // Pending enrollments & admin approval + manual student creation
                Route::get('enrollments',                         [AdminInfoSessionController::class, 'listEnrollments']);
                Route::post('enrollments/{enrollment}/approve',   [AdminInfoSessionController::class, 'approveEnrollment']);
                Route::post('enrollments/{enrollment}/reject',    [AdminInfoSessionController::class, 'rejectEnrollment']);
                Route::post('students',                           [AdminInfoSessionController::class, 'createManualStudent']);

                // Groups of max 12 per degree & transfer
                Route::get('groups',              [AdminInfoSessionController::class, 'listGroups']);
                Route::post('groups',             [AdminInfoSessionController::class, 'createGroup']);
                Route::post('groups/move-student', [AdminInfoSessionController::class, 'moveStudent']);

                // Multi-Channel Notifications (In-App + Web Push, E-mail, SMS) & Schedules & Unified Logs
                Route::post('sms/send',                          [AdminInfoSessionController::class, 'sendManualSms']);
                Route::post('notifications/send',                [AdminInfoSessionController::class, 'sendManualSms']);
                Route::get('sms/schedules',                      [AdminInfoSessionController::class, 'listSmsSchedules']);
                Route::get('notifications/schedules',            [AdminInfoSessionController::class, 'listSmsSchedules']);
                Route::post('sms/schedules',                     [AdminInfoSessionController::class, 'storeSmsSchedule']);
                Route::post('notifications/schedules',           [AdminInfoSessionController::class, 'storeSmsSchedule']);
                Route::patch('sms/schedules/{schedule}/toggle',  [AdminInfoSessionController::class, 'toggleSmsSchedule']);
                Route::delete('sms/schedules/{schedule}',        [AdminInfoSessionController::class, 'destroySmsSchedule']);
                Route::post('sms/dispatch-due',                  [AdminInfoSessionController::class, 'dispatchDueSms']);
                Route::get('sms/logs',                           [AdminInfoSessionController::class, 'listSmsLogs']);
                Route::get('notifications/logs',                 [AdminInfoSessionController::class, 'listSmsLogs']);
            });
        });

    /* ------------- Scanned Paper Attendance Module (Admin Only) ------------- */
    Route::middleware('role:admin|superadmin')
        ->prefix('attendances')
        ->group(function () {
            Route::get('weekly-sheet/pdf',  [AttendanceSheetController::class, 'generateWeeklyPdf']);
            Route::get('weekly-sheet/data', [AttendanceSheetController::class, 'getSheetData']);
            Route::post('upload-scan',      [ScanProcessingController::class, 'uploadScan'])
                ->middleware('throttle:20,1,attendance_scan');
            Route::post('confirm-scan',     [ScanProcessingController::class, 'confirmScan']);
        });

    /* ------------- Teacher Area ------------- */
    Route::prefix('enseignant')->middleware('role:teacher|admin|superadmin')->group(function () {
        Route::get('dashboard/summary', TeacherDashboardSummaryController::class);
        Route::get('emploi-du-temps', [TimetableController::class, 'teacher']);
        Route::get('monthly-plans',   [MonthlyPlanViewController::class, 'teacher']);
        Route::get('degrees',         TeacherDegreeController::class);

        // Attendance (teacher-scoped)
        Route::get('attendance/roster',            [AttendanceTeacherController::class, 'roster']);
        Route::get('degrees/{degree}/students',    [AttendanceTeacherController::class, 'students']);
        Route::post('attendance/session',          [AttendanceTeacherController::class, 'getOrCreateSession']);
        Route::put('attendance/mark',              [AttendanceTeacherController::class, 'mark']);
        Route::get('attendance/session/{session}', [AttendanceTeacherController::class, 'sessionRecords']);

        // Documents & homeworks
        Route::get('documents',               [DocumentController::class, 'teacherIndex']);
        Route::post('documents',              [DocumentController::class, 'store']);
        Route::delete('documents/{document}', [DocumentController::class, 'destroy'])->whereNumber('document');

        Route::get('devoirs',               [HomeworkController::class, 'teacherIndex']);
        Route::post('devoirs',              [HomeworkController::class, 'store']);
        Route::delete('devoirs/{homework}', [HomeworkController::class, 'destroy'])->whereNumber('homework');

        // Grades
        Route::get('degrees/{degree}/grades-leaderboard', TeacherDegreeGradesLeaderboardController::class);
        Route::get('grades',          [GradeController::class, 'index']);
        Route::post('grades',         [GradeController::class, 'store']);
        Route::get('grades/{grade}',  [GradeController::class, 'show']);
        Route::put('grades/{grade}',  [GradeController::class, 'update']);
        Route::patch('grades/{grade}', [GradeController::class, 'update']);

        // Ratings
        Route::get('ratings',             [TeacherRatingController::class, 'index']);
        Route::post('ratings',            [TeacherRatingController::class, 'store']);
        Route::put('ratings/{rating}',    [TeacherRatingController::class, 'update']);
        Route::patch('ratings/{rating}',  [TeacherRatingController::class, 'update']);
        Route::get('degrees/{degree}/ratings-leaderboard', TeacherDegreeRatingsLeaderboardController::class);

        // Teacher Tests (deduplicated)
        Route::prefix('tests')->group(function () {
            Route::get('/students',                [TeacherStudentController::class, 'byDegree']);
            Route::get('/',                        [TestController::class, 'index']);
            Route::post('/',                       [TestController::class, 'store']);
            Route::get('/{test}',                  [TestController::class, 'show']);
            Route::put('/{test}',                  [TestController::class, 'update']);
            Route::delete('/{test}',               [TestController::class, 'destroy']);
            Route::post('/{test}/activate',        [TestController::class, 'activate']);
            Route::post('/{test}/questions',       [TestQuestionController::class, 'store']);
            Route::post('/{test}/assign',          [TestAssignmentController::class, 'assignStudents']);
            Route::delete('/attempts/{attempt}',   [TestAssignmentController::class, 'invalidateAttempt']);
            Route::post('/allow-retry/{assignment}', [TestAssignmentController::class, 'allowRetry']);
            Route::get('/{test}/results',          [TestController::class, 'results']);
            Route::post('/{test}/upload-image',    [TestMediaController::class, 'uploadImage']);
        });

        // Teacher E-Lab catalog, assignments, submissions & grading
        Route::prefix('elab')->group(function () {
            Route::get('experiments',                                [LabExperimentController::class, 'index']);
            Route::get('experiments/{experiment:slug}',              [LabExperimentController::class, 'show']);
            Route::get('assignments',                                [TeacherLabAssignmentController::class, 'index']);
            Route::post('assignments',                               [TeacherLabAssignmentController::class, 'store']);
            Route::get('assignments/{assignment}',                   [TeacherLabAssignmentController::class, 'show']);
            Route::put('assignments/{assignment}',                   [TeacherLabAssignmentController::class, 'update']);
            Route::delete('assignments/{assignment}',                [TeacherLabAssignmentController::class, 'destroy']);
            Route::get('assignments/{assignment}/submissions',       [TeacherLabAssignmentController::class, 'submissions']);
            Route::get('submissions/{submission}',                   [TeacherLabAssignmentController::class, 'showSubmission']);
            Route::post('submissions/{submission}/grade',            [TeacherLabAssignmentController::class, 'gradeSubmission']);
        });
    });

    /* ------------- Student Area ------------- */
    $studentRoutes = function () {
        Route::get('dashboard/summary', StudentDashboardSummaryController::class);
        Route::get('emploi-du-temps', [TimetableController::class, 'student']);
        Route::get('monthly-plans',   [MonthlyPlanViewController::class, 'student']);
        Route::get('documents',       [DocumentController::class, 'studentIndex']);
        Route::get('devoirs',         [HomeworkController::class, 'studentIndex']);
        Route::get('attendance',      [AttendanceReadController::class, 'me']);
        Route::get('grades',          MyGradesController::class);
        Route::get('ratings',         MyRatingsController::class);
        Route::get('avatar',          [MyAvatarController::class, 'show']);
        Route::post('avatar',         [MyAvatarController::class, 'store']);
        Route::get('info-session-reminder', [PushSubscriptionController::class, 'studentReminder']);

        // Student tests
        Route::get('/tests',                      [TestFlowController::class, 'myTests']);
        Route::post('/tests/{test}/start',        [TestFlowController::class, 'start']);
        Route::get('/attempts/{attempt}',         [TestFlowController::class, 'getAttempt']);
        Route::post('/attempts/{attempt}/answer', [TestFlowController::class, 'saveAnswer']);
        Route::post('/attempts/{attempt}/submit', [TestFlowController::class, 'submitAttempt']);
        Route::get('/tests/{test}/result',        [TestFlowController::class, 'result']);

        // Student E-Lab workspace (assigned labs + Sandbox/Free Explore, gated by admin toggle)
        Route::prefix('elab')->middleware('elab.student_access')->group(function () {
            Route::get('sandbox',                         [StudentLabController::class, 'sandboxIndex']);
            Route::get('sandbox/{experiment:slug}',       [StudentLabController::class, 'sandboxShow']);
            Route::get('assignments',                     [StudentLabController::class, 'assignments']);
            Route::get('assignments/{assignment}',        [StudentLabController::class, 'showAssignment']);
            Route::put('assignments/{assignment}/progress', [StudentLabController::class, 'saveProgress']);
            Route::post('assignments/{assignment}/submit',  [StudentLabController::class, 'submit']);
        });
    };

    Route::prefix('eleve')->middleware('role:student')->group($studentRoutes);
    Route::prefix('student')->middleware('role:student')->group($studentRoutes);

    /* ------------- Boursier Area ------------- */
    Route::prefix('boursier')->middleware('role:boursier')->group(function () {
        Route::get('me',             [SelfController::class, 'me']);
        Route::get('contributions',  [ContributionController::class, 'index']);
        Route::post('contributions', [ContributionController::class, 'store']);
    });

    /* ------------- Parent Area ------------- */
    Route::prefix('parent')->middleware('role:parent')->group(function () {
        Route::get('dashboard/summary', ParentDashboardSummaryController::class);
        Route::get('emploi-du-temps',           [TimetableController::class, 'parent']);
        Route::get('children',                  [ParentApiController::class, 'children']);
        Route::get('notifications',             [ParentApiController::class, 'notifications']);
        Route::get('monthly-plans',             [MonthlyPlanViewController::class, 'parent']);
        Route::get('documents',                 [DocumentController::class, 'parentIndex']);
        Route::get('devoirs',                   [HomeworkController::class, 'parentIndex']);
        Route::get('children/{child}/grades',    ChildGradesController::class);
        Route::get('children/{child}/ratings',   ChildRatingsController::class);
        Route::get('elab/children/{child}/labs', [ParentLabController::class, 'childLabs']);
    });

    /* ------------- Académie Pratique & Gamifiée (Phase 1 : Contrôle Professeur — Info & Admin UNIQUEMENT) ------------- */
    Route::prefix('academy/teacher')
        ->middleware(['role:teacher|admin|superadmin', 'informatique.access:academy_teacher'])
        ->group(function () {
            Route::get('context',     [AcademyTeacherController::class, 'context']);
            Route::get('leaderboard', [AcademyTeacherController::class, 'leaderboard']);

            // Parcours (Tracks)
            Route::get('tracks',                 [AcademyTeacherController::class, 'listTracks']);
            Route::post('tracks',                [AcademyTeacherController::class, 'storeTrack']);
            Route::put('tracks/{track}',         [AcademyTeacherController::class, 'updateTrack']);
            Route::delete('tracks/{track}',      [AcademyTeacherController::class, 'destroyTrack']);
            Route::get('tracks/{track}/matrix',  [AcademyTeacherController::class, 'matrix']);

            // Séances (Sessions)
            Route::post('tracks/{track}/sessions', [AcademyTeacherController::class, 'storeSession']);
            Route::put('sessions/{session}',       [AcademyTeacherController::class, 'updateSession']);
            Route::delete('sessions/{session}',    [AcademyTeacherController::class, 'destroySession']);

            // Tâches illimitées (essentiel / avance / boss)
            Route::post('sessions/{session}/tasks', [AcademyTeacherController::class, 'storeTask']);
            Route::put('tasks/{task}',              [AcademyTeacherController::class, 'updateTask']);
            Route::delete('tasks/{task}',           [AcademyTeacherController::class, 'destroyTask']);

            // Contrôle d'accès fin (classe/groupe + overrides individuels élèves informatique validés)
            Route::put('sessions/{session}/access',            [AcademyTeacherController::class, 'setSessionAccess']);
            Route::put('students/{student}/session-access',    [AcademyTeacherController::class, 'setStudentSessionAccess']);
            Route::patch('students/{student}/restriction',     [AcademyTeacherController::class, 'toggleStudentRestriction']);
            Route::post('students/{student}/fraud-penalty',    [AcademyTeacherController::class, 'applyFraudPenalty']);
            Route::get('students/{student}/penalties',         [AcademyTeacherController::class, 'studentPenalties']);
            Route::post('students/{student}/reset-negative-xp',[AcademyTeacherController::class, 'resetStudentNegativeXp']);
            Route::get('penalties',                            [AcademyTeacherController::class, 'listAllPenalties']);
            Route::delete('penalties/{penalty}',               [AcademyTeacherController::class, 'revokeFraudPenalty']);

            // Phase 2 : Mode Séance en classe (Projecteur Énigme/Podium, Support Prof 15m, File de validation)
            Route::get('sessions/{session}/live',              [AcademyLiveController::class, 'live']);
            Route::post('submissions/{submission}/review',     [AcademyLiveController::class, 'reviewSubmission']);
            Route::post('submissions/{submission}/lift-fraud', [AcademyLiveController::class, 'liftSubmissionFraud']);

            // Centre de Débogage & Indices à XP (CRUD Professeur)
            Route::get('sessions/{session}/help-resources',    [AcademyHelpController::class, 'indexForSession']);
            Route::post('help-resources',                      [AcademyHelpController::class, 'store']);
            Route::put('help-resources/{resource}',            [AcademyHelpController::class, 'update']);
            Route::delete('help-resources/{resource}',         [AcademyHelpController::class, 'destroy']);
        });

    /* ------------- Académie Pratique & Gamifiée (Phase 2 : Vue Élève — Informatique validés uniquement) ------------- */
    Route::prefix('academy/student')
        ->middleware('role:student')
        ->group(function () {
            Route::get('access', [AcademyStudentController::class, 'access']);

            Route::middleware('informatique.access:academy_student')->group(function () {
                Route::get('tracks',                       [AcademyStudentController::class, 'tracks']);
                Route::get('sessions/{session}',           [AcademyStudentController::class, 'showSession']);
                Route::post('sessions/{session}/riddle',   [AcademyStudentController::class, 'submitRiddle']);
                Route::post('tasks/{task}/submit',         [AcademyStudentController::class, 'submitTask']);
            });
        });

    // Contrôle Professeur : ouvrir/verrouiller le Centre de Débogage ou les indices d'une tâche (groupe/classe/élève)
    Route::post('academy/help-access/toggle', [AcademyHelpController::class, 'toggleAccess'])
        ->middleware(['role:teacher|admin|superadmin', 'informatique.access:academy_teacher']);

    // Déblocage atomique d'une ressource d'aide (Guide de débogage ou Indice progressif contre XP)
    Route::post('academy/help/{resource}/unlock', [AcademyHelpController::class, 'unlock'])
        ->middleware(['role:student', 'informatique.access:academy_student']);

    /* ------------- Déploiement Projets Étudiants (*.takwa-projets.com) ------------- */
    // Étudiants d'informatique validés uniquement
    Route::prefix('student-projects')
        ->middleware(['role:student', 'informatique.access:academy_student'])
        ->group(function () {
            Route::get('me',           [StudentDeployController::class, 'me']);
            Route::get('me/file',      [StudentDeployController::class, 'readFile']);
            Route::post('me/ai-check', [StudentDeployController::class, 'aiCheck'])
                ->middleware('throttle:5,60,student_ai_check');
            Route::post('deploy',      [StudentDeployController::class, 'deploy'])
                ->middleware('throttle:15,1,student_deploy');
            Route::delete('me',        [StudentDeployController::class, 'destroy']);
        });

    // Vitrine privée des projets publiés — UNIQUEMENT pour Professeur d'Informatique & Administration
    Route::get('staff/student-projects/showcase', [PublicStudentDeployController::class, 'index'])
        ->middleware(['role:teacher|admin|superadmin', 'informatique.access:academy_teacher']);

    // Professeur d'informatique + Admin : verrouillage, prévisualisation, audit IA, validation, publication & suspension
    Route::prefix('teacher/student-projects')
        ->middleware(['role:teacher|admin|superadmin', 'informatique.access:academy_teacher'])
        ->group(function () {
            Route::get('/',                            [TeacherStudentDeployController::class, 'index']);
            Route::patch('settings',                   [TeacherStudentDeployController::class, 'toggleStudentAccess']);
            Route::get('{deployment}',                 [TeacherStudentDeployController::class, 'show']);
            Route::get('{deployment}/file',            [TeacherStudentDeployController::class, 'readFile']);
            Route::get('{deployment}/preview/{path?}', [TeacherStudentDeployController::class, 'preview'])
                ->where('path', '.*');
            Route::post('{deployment}/ai-scan',        [TeacherStudentDeployController::class, 'aiScan'])
                ->middleware('throttle:30,1,teacher_ai_scan');
            Route::post('{deployment}/security-scan',  [TeacherStudentDeployController::class, 'securityScan'])
                ->middleware('throttle:30,1,teacher_security_scan');
            Route::post('{deployment}/approve',        [TeacherStudentDeployController::class, 'approve']);
            Route::post('{deployment}/reject',         [TeacherStudentDeployController::class, 'reject']);
            Route::post('{deployment}/suspend',        [TeacherStudentDeployController::class, 'suspend']);
            Route::delete('{deployment}',              [TeacherStudentDeployController::class, 'destroy']);
        });

    /* ------------- Espace Informatique (Strict Isolation — EnsureInformatiqueAccess) ------------- */
    Route::get('informatique/access', InfoAccessController::class);

    // Gestion de l'accès `has_informatique_access` par élève, enseignant ou groupe (Admin + Prof d'Informatique)
    Route::prefix('informatique/access')
        ->middleware(['role:teacher|admin|superadmin', 'informatique.access:academy_teacher'])
        ->group(function () {
            Route::get('manage',           [InfoAccessController::class, 'manage']);
            Route::patch('users/{user}',   [InfoAccessController::class, 'toggleUser']);
            Route::patch('groups/{group}', [InfoAccessController::class, 'toggleGroup']);
        });

    // Langages dynamiques de l'éditeur & proxy d'exécution sécurisé (Piston)
    Route::get('informatique/languages', [InfoLanguageController::class, 'index'])
        ->middleware('informatique.access:any');

    Route::post('informatique/execute', [InfoLanguageController::class, 'execute'])
        ->middleware(['informatique.access:any', 'throttle:30,1']);

    Route::prefix('informatique/languages')
        ->middleware(['role:teacher|admin|superadmin', 'informatique.access:academy_teacher'])
        ->group(function () {
            Route::post('/',                    [InfoLanguageController::class, 'store']);
            Route::put('{language}',            [InfoLanguageController::class, 'update']);
            Route::patch('{language}/toggle',   [InfoLanguageController::class, 'toggle']);
            Route::delete('{language}',         [InfoLanguageController::class, 'destroy']);
        });

    Route::prefix('informatique')->middleware('informatique.access:info_any')->group(function () {
        // Shared read endpoints (Info Teacher, Enrolled Info Student, Admin Read-Only)
        Route::get('lessons',          [InfoLessonController::class, 'index']);
        Route::get('lessons/{lesson}', [InfoLessonController::class, 'show']);

        // Student-only submission endpoint
        Route::post('exercises/{exercise}/submit', [InfoSubmissionController::class, 'submit'])
            ->middleware('informatique.access:info_student');

        // Teacher management & grading endpoints (Admin gets GET read-only oversight via middleware)
        Route::middleware('informatique.access:info_teacher')->group(function () {
            Route::get('classes',                              [InfoLessonController::class, 'classes']);
            Route::post('lessons',                             [InfoLessonController::class, 'store']);
            Route::put('lessons/{lesson}',                     [InfoLessonController::class, 'update']);
            Route::delete('lessons/{lesson}',                  [InfoLessonController::class, 'destroy']);
            Route::post('lessons/{lesson}/exercises',          [InfoLessonController::class, 'storeExercise']);
            Route::put('exercises/{exercise}',                 [InfoLessonController::class, 'updateExercise']);
            Route::delete('exercises/{exercise}',              [InfoLessonController::class, 'destroyExercise']);
            Route::get('exercises/{exercise}/submissions',     [InfoSubmissionController::class, 'indexForExercise']);
            Route::post('submissions/{submission}/grade',      [InfoSubmissionController::class, 'grade']);
        });
    });
});
