<?php

namespace App\Services\SmartScan;

use App\Models\AttendanceSession;
use App\Models\Degree;
use App\Models\Group;
use App\Models\Subject;
use App\Models\Timetable;
use App\Models\User;
use App\Services\SmartScan\Contracts\DocumentScanParserInterface;
use App\Services\SmartScan\Contracts\VisionProviderInterface;
use App\Services\SmartScan\Parsers\AbsenceSheetParser;
use App\Services\SmartScan\Parsers\EvaluationSheetParser;
use App\Services\SmartScan\Parsers\GradesSheetParser;
use Carbon\Carbon;
use Illuminate\Http\UploadedFile;
use InvalidArgumentException;
use RuntimeException;

class DocumentScanService
{
    /** @var array<string, DocumentScanParserInterface> */
    protected array $parsers;

    public function __construct(
        protected VisionProviderInterface $visionProvider,
        protected StudentFuzzyMatcher $fuzzyMatcher,
        AbsenceSheetParser $absenceParser,
        GradesSheetParser $gradesParser,
        EvaluationSheetParser $evaluationParser,
    ) {
        $this->parsers = [
            $absenceParser->type()    => $absenceParser,
            $gradesParser->type()     => $gradesParser,
            $evaluationParser->type() => $evaluationParser,
        ];
    }

    /**
     * Analyze a paper document (photo or PDF) via the configured multimodal Vision API
     * and return structured, fuzzy-matched preview data WITHOUT writing anything to DB.
     *
     * @param  array<string, mixed> $options
     * @return array<string, mixed>
     */
    public function analyze(string $documentType, UploadedFile $file, array $options): array
    {
        $parser = $this->resolveParser($documentType);

        $mimeType = strtolower((string) ($file->getMimeType() ?: $file->getClientMimeType()));
        $allowedMimes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'application/pdf'];
        if (!in_array($mimeType, $allowedMimes, true)) {
            throw new InvalidArgumentException("Format non supporté ({$mimeType}). Utilisez JPG, PNG, WEBP ou PDF.");
        }

        // Guard against image bombs before reading into memory
        if (str_starts_with($mimeType, 'image/')) {
            $info = @getimagesize($file->getRealPath());
            if ($info) {
                $w = (int) ($info[0] ?? 0);
                $h = (int) ($info[1] ?? 0);
                if ($w > 8000 || $h > 8000 || ($w * $h) > 40000000) {
                    throw new InvalidArgumentException("Dimensions de l'image trop grandes. Réduisez la résolution et réessayez.");
                }
            }
        }

        $binary = file_get_contents($file->getRealPath());
        if ($binary === false || $binary === '') {
            throw new RuntimeException("Impossible de lire le fichier envoyé.");
        }

        $degreeId = (int) $options['degree_id'];
        $groupId  = !empty($options['group_id']) ? (int) $options['group_id'] : null;

        $degree = Degree::findOrFail($degreeId);
        $group  = $groupId ? Group::find($groupId) : null;

        // Load students strictly scoped to the chosen degree (and optional group)
        $roster = $this->loadRoster($degreeId, $groupId);

        // Build read-only context for prompt + normalization
        $context = [
            'document_type' => $documentType,
            'degree_id'     => $degree->id,
            'degree_name'   => $degree->name,
            'group_id'      => $group?->id,
            'group_name'    => $group?->name,
            'roster'        => $roster,
        ];

        $sessions = [];
        if ($documentType === 'absences') {
            $weekNumber = !empty($options['week_number']) ? (int) $options['week_number'] : (int) now()->isoWeek();
            $year       = !empty($options['year']) ? (int) $options['year'] : (int) now()->isoWeekYear();
            $sessions   = $this->readWeeklySessionsPreview($degreeId, $weekNumber, $year, $groupId);

            $context['week_number'] = $weekNumber;
            $context['year']        = $year;
            $context['sessions']    = $sessions;
        }

        if ($documentType === 'grades') {
            $subject = !empty($options['subject_id']) ? Subject::find((int) $options['subject_id']) : null;
            $context['subject_id']   = $subject?->id;
            $context['subject_name'] = $subject?->name;
            $context['term']         = (string) ($options['term'] ?? 'S1');
            $context['exam_type']    = (string) ($options['exam_type'] ?? 'Exam');
            $context['title']        = isset($options['title']) ? trim((string) $options['title']) : null;
            $context['max_score']    = isset($options['max_score']) && is_numeric($options['max_score'])
                ? (float) $options['max_score']
                : 20.0;
            $context['graded_at']    = $options['graded_at'] ?? null;
            $context['teacher_id']   = !empty($options['teacher_id']) ? (int) $options['teacher_id'] : null;
        }

        if ($documentType === 'evaluations') {
            $teacher = !empty($options['teacher_id']) ? User::find((int) $options['teacher_id']) : null;
            $context['teacher_id']   = $teacher?->id;
            $context['teacher_name'] = $teacher?->full_name;
            $context['rater_role']   = (string) ($options['rater_role'] ?? ($teacher ? 'teacher' : 'admin'));
            $context['term']         = (string) ($options['term'] ?? 'S1');
            $context['rated_at']     = $options['rated_at'] ?? now()->toDateString();
        }

        $prompt = $parser->buildPrompt($context);
        $schema = $parser->responseSchema();

        $rawPayload = $this->visionProvider->extract(
            $binary,
            $mimeType === 'image/jpg' ? 'image/jpeg' : $mimeType,
            $prompt,
            $schema,
            $context
        );

        $normalized  = $parser->normalize($rawPayload, $context);
        $matchedRows = $this->fuzzyMatcher->matchRows($normalized['rows'], $roster);

        // Compute review summary metrics
        $summary = [
            'total_rows'        => count($matchedRows),
            'high_confidence'   => 0,
            'medium_confidence' => 0,
            'low_confidence'    => 0,
            'uncertain_rows'    => 0,
            'duplicate_matches' => 0,
        ];

        foreach ($matchedRows as $row) {
            $conf = $row['match_confidence'] ?? 'low';
            if ($conf === 'high') {
                $summary['high_confidence']++;
            } elseif ($conf === 'medium') {
                $summary['medium_confidence']++;
            } else {
                $summary['low_confidence']++;
            }

            if (!empty($row['row_uncertain']) || $conf !== 'high') {
                $summary['uncertain_rows']++;
            }
            if (!empty($row['duplicate_student_match'])) {
                $summary['duplicate_matches']++;
            }
        }

        return [
            'document_type'  => $documentType,
            'schema_version' => $parser->schemaVersion(),
            'provider'       => $this->visionProvider->name(),
            'context'        => [
                'degree_id'    => $degree->id,
                'degree_name'  => $degree->name,
                'group_id'     => $group?->id,
                'group_name'   => $group?->name,
                'week_number'  => $context['week_number'] ?? null,
                'year'         => $context['year'] ?? null,
                'subject_id'   => $context['subject_id'] ?? null,
                'subject_name' => $context['subject_name'] ?? null,
                'term'         => $context['term'] ?? null,
                'exam_type'    => $context['exam_type'] ?? null,
                'title'        => $context['title'] ?? null,
                'max_score'    => $context['max_score'] ?? null,
                'graded_at'    => $context['graded_at'] ?? null,
                'teacher_id'   => $context['teacher_id'] ?? null,
                'teacher_name' => $context['teacher_name'] ?? null,
                'rater_role'   => $context['rater_role'] ?? null,
                'rated_at'     => $context['rated_at'] ?? null,
            ],
            'meta'     => $normalized['meta'],
            'warnings' => $normalized['warnings'],
            'summary'  => $summary,
            'roster'   => $roster,
            'sessions' => $sessions,
            'rows'     => $matchedRows,
        ];
    }

    /**
     * Load student roster for a degree (and optional group).
     *
     * @return array<int, array{id: int, firstname: string, lastname: string, full_name: string}>
     */
    public function loadRoster(int $degreeId, ?int $groupId = null): array
    {
        $query = User::query()
            ->where(function ($q) {
                $q->where('role', 'student')
                    ->orWhereHas('roles', fn ($r) => $r->where('name', 'student'));
            })
            ->where('degree_id', $degreeId);

        if ($groupId) {
            $query->where(function ($q) use ($groupId) {
                $q->where('group_id', $groupId)
                    ->orWhereHas('groups', fn ($g) => $g->where('groups.id', $groupId));
            });
        }

        return $query
            ->orderBy('lastname')
            ->orderBy('firstname')
            ->get(['id', 'firstname', 'lastname'])
            ->map(fn (User $u) => [
                'id'        => (int) $u->id,
                'firstname' => (string) ($u->firstname ?? ''),
                'lastname'  => (string) ($u->lastname ?? ''),
                'full_name' => trim("{$u->lastname} {$u->firstname}"),
            ])
            ->values()
            ->all();
    }

    /**
     * Read-only preview of effective attendance sessions for the selected ISO week.
     * NEVER inserts rows into DB during scan preview; if sessions aren't materialized yet,
     * falls back to read-only Timetable slots (persisted only upon final commit).
     *
     * @return array<int, array<string, mixed>>
     */
    public function readWeeklySessionsPreview(int $degreeId, int $weekNumber, int $year, ?int $groupId = null): array
    {
        $monday = Carbon::now()->setISODate($year, $weekNumber)->startOfWeek(Carbon::MONDAY);
        $sunday = (clone $monday)->addDays(6);

        $existing = AttendanceSession::query()
            ->where('degree_id', $degreeId)
            ->whereBetween('session_date', [$monday->toDateString(), $sunday->toDateString()])
            ->when($groupId, fn ($q) => $q->where(fn ($sub) => $sub->whereNull('group_id')->orWhere('group_id', $groupId)))
            ->with(['subject:id,name', 'teacher:id,firstname,lastname'])
            ->orderBy('session_date')
            ->orderBy('start_time')
            ->get();

        if ($existing->isNotEmpty()) {
            return $existing->map(fn (AttendanceSession $s) => [
                'id'           => (int) $s->id,
                'virtual'      => false,
                'date'         => $s->session_date->toDateString(),
                'start_time'   => substr((string) ($s->start_time ?? '08:00'), 0, 5),
                'end_time'     => substr((string) ($s->end_time ?? '09:30'), 0, 5),
                'subject_id'   => $s->subject_id ? (int) $s->subject_id : null,
                'subject_name' => $s->subject?->name ?? ($s->title ?: 'Séance'),
                'teacher_id'   => $s->teacher_id ? (int) $s->teacher_id : null,
                'teacher_name' => $s->teacher ? trim("{$s->teacher->firstname} {$s->teacher->lastname}") : null,
                'timetable_id' => $s->timetable_id ? (int) $s->timetable_id : null,
            ])->values()->all();
        }

        // Read-only preview from recurring Timetable slots (zero DB writes)
        $timetables = Timetable::query()
            ->where('degree_id', $degreeId)
            ->when($groupId, fn ($q) => $q->where(fn ($sub) => $sub->whereNull('group_id')->orWhere('group_id', $groupId)))
            ->with(['subject:id,name', 'teacher:id,firstname,lastname'])
            ->orderBy('day_of_week')
            ->orderBy('start_time')
            ->get();

        return $timetables->map(function (Timetable $tt) use ($monday) {
            $dayOffset   = max(0, min(6, (int) $tt->day_of_week - 1));
            $sessionDate = (clone $monday)->addDays($dayOffset)->toDateString();
            $startTime   = substr((string) ($tt->start_time ?? '08:00'), 0, 5);
            $endTime     = substr((string) ($tt->end_time ?? '09:30'), 0, 5);

            return [
                'id'           => null,
                'virtual'      => true,
                'date'         => $sessionDate,
                'start_time'   => $startTime,
                'end_time'     => $endTime,
                'subject_id'   => $tt->subject_id ? (int) $tt->subject_id : null,
                'subject_name' => $tt->subject?->name ?? 'Séance',
                'teacher_id'   => $tt->teacher_id ? (int) $tt->teacher_id : null,
                'teacher_name' => $tt->teacher ? trim("{$tt->teacher->firstname} {$tt->teacher->lastname}") : null,
                'timetable_id' => (int) $tt->id,
            ];
        })->values()->all();
    }

    protected function resolveParser(string $documentType): DocumentScanParserInterface
    {
        $key = strtolower(trim($documentType));
        if (!isset($this->parsers[$key])) {
            throw new InvalidArgumentException("Type de document inconnu : {$documentType}");
        }

        return $this->parsers[$key];
    }
}
