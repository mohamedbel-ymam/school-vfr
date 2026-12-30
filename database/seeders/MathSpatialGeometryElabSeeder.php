<?php

namespace Database\Seeders;

use App\Models\LabExperiment;
use Illuminate\Database\Seeder;

/**
 * Seeds the course-dedicated 3D E-Lab experiment & its 5 sub-experiments for:
 * - Professeur concerné : Mathématiques (`subject = 'math'`)
 * - Cours : La Géométrie dans l'espace (Programme officiel marocain — 2ème Année Bac)
 * - Niveau concerné : 2ème Année Bac
 * - `requires_assignment = true` (visible uniquement au prof de Maths / Info / Admin,
 *   et débloqué pour les élèves uniquement lorsque le prof l'attribue à leur niveau).
 */
class MathSpatialGeometryElabSeeder extends Seeder
{
    public function run(): void
    {
        $experiments = [
            [
                'subject'             => 'math',
                'title'               => "Espace Vectoriel : L'Architecte 3D (Parcours Complet)",
                'slug'                => 'math-2bac-espace-architecte-3d',
                'description'         => "Laboratoire 3D interactif complet conforme au programme marocain de 2ème Année Bac (La Géométrie dans l'espace). Regroupe les 5 missions progressives et le mode libre : produit scalaire, plan et distance, droite paramétrique et plan, produit vectoriel et aires, sphère-plan et droite-sphère. Compatible téléphone, ordinateur et tableau interactif (TBI).",
                'difficulty_level'    => 'advanced',
                'simulation_type'     => 'spatial_geometry_3d',
                'default_parameters'  => [
                    'initial_mission' => 1,
                    'lock_mission'    => false,
                    'free_mode'       => false,
                ],
                'instructions'        => [
                    'objectives'    => [
                        "Étudier l'orthogonalité dans un repère orthonormé direct à l'aide du produit scalaire.",
                        "Déterminer l'équation cartésienne d'un plan (P), son vecteur normal et la distance d'un point à un plan.",
                        "Étudier la position relative d'une droite paramétrique (D) et d'un plan (P), et déterminer leur point d'intersection I.",
                        "Utiliser le produit vectoriel pour calculer l'aire d'un parallélogramme, l'aire d'un triangle ABC et tester l'alignement.",
                        "Étudier les intersections sphère-plan (tangence et cercle section) et droite-sphère par discriminant.",
                    ],
                    'steps'         => [
                        "Parcourez les 5 missions (M1 à M5) en manipulant les points 3D ou les boutons - / + de l'inspecteur analytique.",
                        "En classe sur écran interactif, activez le bouton « Tableau TBI » pour agrandir les formules et les commandes tactiles.",
                        "Enregistrez au moins une mesure par mission dans le tableau de mesures.",
                        "Rédigez dans le compte-rendu les propriétés clés à retenir pour l'Examen National.",
                    ],
                    'formula'       => "d(A, (P)) = |axA + byA + czA + d| / sqrt(a^2 + b^2 + c^2) ; r = sqrt(R^2 - d^2)",
                    'formula_latex' => "\\vec{u}\\cdot\\vec{v} = 0 \\;\\; ; \\;\\; d(A,(P)) = \\dfrac{|ax_A+by_A+cz_A+d|}{\\sqrt{a^2+b^2+c^2}} \\;\\; ; \\;\\; \\mathcal{A}(ABC) = \\dfrac{1}{2}\\|\\overrightarrow{AB}\\wedge\\overrightarrow{AC}\\| \\;\\; ; \\;\\; R^2 = d^2 + r^2",
                ],
                'is_active'           => true,
                'requires_assignment' => true,
                'target_level'        => '2ème Année Bac',
                'course_chapter'      => "La Géométrie dans l'espace",
            ],
            [
                'subject'             => 'math',
                'title'               => "Mission 1 — Le Radar d'Orthogonalité (Produit Scalaire 3D)",
                'slug'                => 'math-2bac-espace-m1-produit-scalaire',
                'description'         => "Sous-expérience dédiée au produit scalaire dans l'espace (2ème Année Bac) : déplacez le vecteur v en 3D autour de O, observez la projection orthogonale selon le signe du produit scalaire et déclenchez le verrouillage orthogonal à 90 degrés.",
                'difficulty_level'    => 'beginner',
                'simulation_type'     => 'spatial_geometry_3d',
                'default_parameters'  => [
                    'initial_mission' => 1,
                    'lock_mission'    => true,
                    'u'               => [3, 1, 1],
                    'v'               => [1, 2, 2],
                ],
                'instructions'        => [
                    'objectives'    => [
                        "Calculer le produit scalaire analytique xx' + yy' + zz' dans un repère orthonormé direct.",
                        "Relier le signe du produit scalaire à la mesure de l'angle entre deux vecteurs (aigu, droit, obtus).",
                        "Visualiser géométriquement que les vecteurs orthogonaux à un vecteur non nul forment un plan vectoriel.",
                    ],
                    'steps'         => [
                        "Déplacez le vecteur v (poignée 3D ou boutons - / +) pour obtenir un produit scalaire positif (cyan) puis négatif (orange).",
                        "Annulez le produit scalaire pour faire apparaître l'angle droit vert et le plan orthogonal.",
                        "Enregistrez 3 relevés (angle aigu, angle droit, angle obtus) puis formulez votre conclusion.",
                    ],
                    'formula'       => "u . v = xx' + yy' + zz' = ||u|| ||v|| cos(theta)",
                    'formula_latex' => "\\vec{u}\\cdot\\vec{v} = xx' + yy' + zz' = \\|\\vec{u}\\|\\,\\|\\vec{v}\\|\\cos(\\theta) \\quad ; \\quad \\vec{u} \\perp \\vec{v} \\iff \\vec{u}\\cdot\\vec{v} = 0",
                ],
                'is_active'           => true,
                'requires_assignment' => true,
                'target_level'        => '2ème Année Bac',
                'course_chapter'      => "La Géométrie dans l'espace",
            ],
            [
                'subject'             => 'math',
                'title'               => "Mission 2 — La Voile et le Mât (Plan, Vecteur Normal et Distance)",
                'slug'                => 'math-2bac-espace-m2-plan-distance',
                'description'         => "Sous-expérience dédiée à l'équation cartésienne d'un plan (P) : orientez le vecteur normal n(a ; b ; c), faites varier le paramètre d et mesurez la distance orthogonale d(A, (P)) entre le point A et son projeté orthogonal H.",
                'difficulty_level'    => 'intermediate',
                'simulation_type'     => 'spatial_geometry_3d',
                'default_parameters'  => [
                    'initial_mission' => 2,
                    'lock_mission'    => true,
                    'n'               => [1, 1, 2],
                    'plane_d'         => -2,
                    'point_a'         => [2, 2, 3],
                ],
                'instructions'        => [
                    'objectives'    => [
                        "Interpréter géométriquement le vecteur normal n(a ; b ; c) et le réel d dans ax + by + cz + d = 0.",
                        "Repérer le projeté orthogonal H d'un point A sur un plan (P).",
                        "Vérifier numériquement la formule de distance d'un point à un plan.",
                    ],
                    'steps'         => [
                        "Modifiez les composantes du vecteur normal n et observez l'orientation instantanée du plan (P).",
                        "Faites varier le paramètre d et déplacez le point A tout en observant H et la distance d(A, (P)).",
                        "Placez A sur le plan (P) de sorte que d(A, (P)) = 0 et enregistrez vos mesures.",
                    ],
                    'formula'       => "d(A, (P)) = |a xA + b yA + c zA + d| / sqrt(a^2 + b^2 + c^2)",
                    'formula_latex' => "(P) : ax + by + cz + d = 0 \\quad ; \\quad d(A,(P)) = \\dfrac{|ax_A + by_A + cz_A + d|}{\\sqrt{a^2 + b^2 + c^2}}",
                ],
                'is_active'           => true,
                'requires_assignment' => true,
                'target_level'        => '2ème Année Bac',
                'course_chapter'      => "La Géométrie dans l'espace",
            ],
            [
                'subject'             => 'math',
                'title'               => "Mission 3 — Tir de Précision (Droite Paramétrique et Plan)",
                'slug'                => 'math-2bac-espace-m3-droite-plan',
                'description'         => "Sous-expérience dédiée à la représentation paramétrique d'une droite (D) et son intersection avec un plan (P) : distinguez parallélisme et perpendicularité, évitez le piège classique de l'Examen National et déterminez le point d'intersection I.",
                'difficulty_level'    => 'intermediate',
                'simulation_type'     => 'spatial_geometry_3d',
                'default_parameters'  => [
                    'initial_mission' => 3,
                    'lock_mission'    => true,
                    'n'               => [0, 0, 1],
                    'plane_d'         => -1,
                    'point_a'         => [-2, -1, 3],
                    'line_dir'        => [1, 1, -1],
                    'line_t'          => 0,
                ],
                'instructions'        => [
                    'objectives'    => [
                        "Lire et manipuler une représentation paramétrique de droite (D) dans l'espace.",
                        "Distinguer les critères de parallélisme et de perpendicularité entre une droite et un plan.",
                        "Déterminer la valeur du paramètre t correspondant au point d'intersection I de (D) et (P).",
                    ],
                    'steps'         => [
                        "Réglez le vecteur directeur u de (D) pour rendre (D) parallèle au plan (P).",
                        "Rendez ensuite (D) perpendiculaire au plan (P) en alignant u et n.",
                        "Revenez à une droite sécante et ajustez t pour amener le point mobile M(t) sur le point d'intersection I.",
                    ],
                    'formula'       => "(D) // (P) <=> u.n = 0 ; (D) perp (P) <=> u ^ n = 0",
                    'formula_latex' => "(D) \\parallel (P) \\iff \\vec{u}\\cdot\\vec{n} = 0 \\quad ; \\quad (D) \\perp (P) \\iff \\vec{u}\\wedge\\vec{n} = \\vec{0}",
                ],
                'is_active'           => true,
                'requires_assignment' => true,
                'target_level'        => '2ème Année Bac',
                'course_chapter'      => "La Géométrie dans l'espace",
            ],
            [
                'subject'             => 'math',
                'title'               => "Mission 4 — La Force Perpendiculaire (Produit Vectoriel et Aires)",
                'slug'                => 'math-2bac-espace-m4-produit-vectoriel',
                'description'         => "Sous-expérience dédiée au produit vectoriel dans l'espace : manipulez les points B et C pour observer le vecteur produit vectoriel orthogonal au plan (ABC), l'aire du parallélogramme, l'aire du triangle ABC et la condition d'alignement.",
                'difficulty_level'    => 'intermediate',
                'simulation_type'     => 'spatial_geometry_3d',
                'default_parameters'  => [
                    'initial_mission' => 4,
                    'lock_mission'    => true,
                    'point_a'         => [0, 0, 0],
                    'point_b'         => [3, 1, 0],
                    'point_c'         => [1, 3, 1],
                ],
                'instructions'        => [
                    'objectives'    => [
                        "Calculer analytiquement les coordonnées du produit vectoriel de deux vecteurs.",
                        "Calculer l'aire d'un parallélogramme et celle d'un triangle ABC à l'aide de la norme du produit vectoriel.",
                        "Reconnaître l'alignement de trois points lorsque le produit vectoriel est nul.",
                    ],
                    'steps'         => [
                        "Déplacez B et C en 3D et observez comment le vecteur normal varie avec l'aire de la surface.",
                        "Enregistrez 3 configurations (dont une aire triangulaire supérieure ou égale à 4 u²).",
                        "Alignez A, B et C pour constater que le produit vectoriel s'annule et que l'aire devient nulle.",
                    ],
                    'formula'       => "Aire(ABC) = (1/2) ||AB ^ AC||",
                    'formula_latex' => "\\mathcal{A}(\\text{Parallélogramme}) = \\|\\overrightarrow{AB}\\wedge\\overrightarrow{AC}\\| \\quad ; \\quad \\mathcal{A}(ABC) = \\dfrac{1}{2}\\,\\|\\overrightarrow{AB}\\wedge\\overrightarrow{AC}\\|",
                ],
                'is_active'           => true,
                'requires_assignment' => true,
                'target_level'        => '2ème Année Bac',
                'course_chapter'      => "La Géométrie dans l'espace",
            ],
            [
                'subject'             => 'math',
                'title'               => "Mission 5 — Le Scanner Sphérique (Sphère, Plan et Droite — Examen National)",
                'slug'                => 'math-2bac-espace-m5-scanner-spherique',
                'description'         => "Sous-expérience de synthèse niveau Examen National : faites varier le paramètre d du plan (P), le rayon R de la sphère (S) et la direction de la droite (D) pour étudier tangence, cercle d'intersection et discriminant droite-sphère.",
                'difficulty_level'    => 'advanced',
                'simulation_type'     => 'spatial_geometry_3d',
                'default_parameters'  => [
                    'initial_mission' => 5,
                    'lock_mission'    => true,
                    'n'               => [0, 0, 1],
                    'plane_d'         => -1,
                    'omega'           => [0, 0, 2],
                    'sphere_r'        => 2.5,
                    'point_a'         => [-4, 0, 2],
                    'line_dir'        => [1, 0.25, 0],
                ],
                'instructions'        => [
                    'objectives'    => [
                        "Étudier la position relative d'un plan (P) et d'une sphère (S) en comparant d(Ω, (P)) et R.",
                        "Déterminer le centre H et le rayon r du cercle d'intersection à l'aide du théorème de Pythagore.",
                        "Résoudre l'intersection d'une droite (D) et d'une sphère (S) à l'aide du discriminant de l'équation du second degré.",
                    ],
                    'steps'         => [
                        "Réglez d pour obtenir une section circulaire (d < R) et relevez d, R et r.",
                        "Ajustez d jusqu'à obtenir la tangence exacte d = R (halo doré au point H).",
                        "Orientez la droite (D) pour observer les trois cas du discriminant : positif (2 points), nul (1 point) et négatif (aucun point).",
                    ],
                    'formula'       => "d = R (tangence) ; d < R => r = sqrt(R^2 - d^2) ; Delta = B^2 - 4AC",
                    'formula_latex' => "d = R\\;(\\text{Tangence}) \\;\\; ; \\;\\; d < R \\implies r = \\sqrt{R^2 - d^2} \\;\\; ; \\;\\; \\Delta = B^2 - 4AC",
                ],
                'is_active'           => true,
                'requires_assignment' => true,
                'target_level'        => '2ème Année Bac',
                'course_chapter'      => "La Géométrie dans l'espace",
            ],
        ];

        foreach ($experiments as $item) {
            $existing = LabExperiment::where('slug', $item['slug'])->first();
            if ($existing) {
                // Keep admin's `is_active` toggle untouched while refreshing clean Moroccan notation & metadata
                $existing->update([
                    'title'               => $item['title'],
                    'description'         => $item['description'],
                    'instructions'        => $item['instructions'],
                    'target_level'        => $item['target_level'],
                    'course_chapter'      => $item['course_chapter'],
                    'requires_assignment' => true,
                ]);
            } else {
                LabExperiment::create($item);
            }
        }
    }
}
