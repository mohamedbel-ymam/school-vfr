<?php

return [
    /*
    |--------------------------------------------------------------------------
    | E-Lab Disciplines Registry (Extensible for Future Labs)
    |--------------------------------------------------------------------------
    | Each key corresponds to `lab_experiments.subject`.
    | Adding a new lab subject in the future only requires seeding experiments
    | with its key — teacher isolation works automatically via `teacher_subject_rules`.
    */
    'disciplines' => [
        'math' => [
            'label' => 'Mathématiques',
        ],
        'physics' => [
            'label' => 'Physique',
        ],
        'chemistry' => [
            'label' => 'Chimie',
        ],
        'svt' => [
            'label' => 'Biologie & Géologie',
        ],
        // Upcoming E-Lab disciplines (ready for strict teacher scoping)
        'english' => [
            'label' => 'Anglais',
        ],
        'arabic' => [
            'label' => 'Arabe',
        ],
        'history_geo' => [
            'label' => 'Histoire-Géographie',
        ],
        'islamic_edu' => [
            'label' => 'Éducation Islamique',
        ],
        'french' => [
            'label' => 'Français',
        ],
        'philosophy' => [
            'label' => 'Philosophie',
        ],
    ],

    /*
    |--------------------------------------------------------------------------
    | School Subject -> Allowed E-Lab Disciplines Mapping (for Teachers)
    |--------------------------------------------------------------------------
    | Matched against normalized (lowercase, accent-stripped) `subjects.code`
    | and `subjects.name`.
    | Note: Informatique teachers (and Admins) always receive FULL access to
    | ALL E-Lab disciplines (`has_full_access = true`).
    */
    'teacher_subject_rules' => [
        // Physique-Chimie -> Physique + Chimie
        [
            'codes'          => ['pc', 'phy', 'phys', 'physique', 'chim', 'chimie', 'spc', 'sp'],
            'keywords'       => ['physique', 'chimie'],
            'lab_subjects'   => ['physics', 'chemistry'],
        ],
        // SVT -> Biologie & Géologie (`svt`)
        [
            'codes'          => ['svt', 'bio', 'biologie', 'geologie'],
            'keywords'       => ['svt', 'science de la vie', 'sciences de la vie', 'biolog', 'geolog'],
            'lab_subjects'   => ['svt'],
        ],
        // Mathématiques -> Math
        [
            'codes'          => ['math', 'maths'],
            'keywords'       => ['math'],
            'lab_subjects'   => ['math'],
        ],
        // Anglais -> English (future labs)
        [
            'codes'          => ['ang', 'eng', 'en', 'anglais'],
            'keywords'       => ['anglais', 'english'],
            'lab_subjects'   => ['english'],
        ],
        // Arabe -> Arabic (future labs)
        [
            'codes'          => ['arab', 'ar', 'arabe'],
            'keywords'       => ['arabe', 'arabic'],
            'lab_subjects'   => ['arabic'],
        ],
        // Histoire-Géographie -> History-Geo (future labs)
        [
            'codes'          => ['his-geo', 'his_geo', 'hg', 'hist', 'histgeo', 'histoire', 'geographie'],
            'keywords'       => ['histoire', 'geographie'],
            'lab_subjects'   => ['history_geo'],
        ],
        // Éducation Islamique -> Islamic Education (future labs)
        [
            'codes'          => ['educ-isl', 'educ_isl', 'edu-isl', 'ei', 'isl', 'islamique'],
            'keywords'       => ['islamiq', 'education islamique', 'islam'],
            'lab_subjects'   => ['islamic_edu'],
        ],
        // Français -> French (future labs)
        [
            'codes'          => ['fr', 'fra', 'francais'],
            'keywords'       => ['francais', 'french'],
            'lab_subjects'   => ['french'],
        ],
        // Philosophie -> Philosophy (future labs)
        [
            'codes'          => ['philo', 'phi', 'philosophie'],
            'keywords'       => ['philosoph'],
            'lab_subjects'   => ['philosophy'],
        ],
    ],
];
