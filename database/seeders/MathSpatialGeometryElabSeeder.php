<?php

namespace Database\Seeders;

use App\Models\LabExperiment;
use Illuminate\Database\Seeder;

/**
 * Seeds the course-dedicated 3D E-Lab experiment & its 5 sub-experiments for:
 * - Professeur concerné : Mathématiques (`subject = 'math'`)
 * - Cours : La Géométrie dans l'espace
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
                'description'         => "Laboratoire 3D interactif complet du chapitre « La Géométrie dans l'espace » (2ème Année Bac) avec les 5 missions progressives + Mode Libre : produit scalaire & orthogonalité, plan & distance, droite paramétrique & intersection, produit vectoriel & aires, sphère-plan & droite-sphère.",
                'difficulty_level'    => 'advanced',
                'simulation_type'     => 'spatial_geometry_3d',
                'default_parameters'  => [
                    'initial_mission' => 1,
                    'lock_mission'    => false,
                    'free_mode'       => false,
                ],
                'instructions'        => [
                    'objectives' => [
                        "Vérifier l'orthogonalité dans l'espace via le produit scalaire (u⃗·v⃗ = 0).",
                        "Maîtriser l'équation cartésienne d'un plan (P), son vecteur normal n⃗ et la distance d(A, (P)).",
                        "Déterminer les positions relatives droite-plan et le point d'impact I = (D) ∩ (P).",
                        "Calculer le produit vectoriel AB⃗ ∧ AC⃗, l'aire d'un parallélogramme et du triangle ABC.",
                        "Étudier les intersections sphère-plan (d vs R, r = √(R² - d²)) et droite-sphère (discriminant Δ).",
                    ],
                    'steps'      => [
                        'Réalisez les 5 missions dans l’ordre (M1 à M5) en manipulant les poignées 3D et les sliders analytiques.',
                        'Suivez les alertes et validations du mentor Dr. Khawarizmi et utilisez les vues caméra rapides (3D, XY, XZ, ⊥(P)).',
                        'Enregistrez au moins une mesure représentative par mission dans le tableau de mesures.',
                        'Rédigez une synthèse des réflexes clés pour l’examen national dans votre compte-rendu.',
                    ],
                    'formula'    => "u⃗·v⃗ = 0  |  d(A,(P)) = |ax+by+cz+d|/‖n⃗‖  |  Aire(ABC) = ½‖AB⃗∧AC⃗‖  |  R² = d² + r²",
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
                'description'         => "Sous-expérience dédiée au produit scalaire dans l'espace : manipulez v⃗ en 3D autour de O, observez la projection orthogonale colorée selon le signe de u⃗·v⃗ et déclenchez le verrouillage orthogonal (90° + plan orthogonal).",
                'difficulty_level'    => 'beginner',
                'simulation_type'     => 'spatial_geometry_3d',
                'default_parameters'  => [
                    'initial_mission' => 1,
                    'lock_mission'    => true,
                    'u'               => [3, 1, 1],
                    'v'               => [1, 2, 2],
                ],
                'instructions'        => [
                    'objectives' => [
                        "Calculer le produit scalaire analytique u⃗·v⃗ = xx' + yy' + zz' dans un repère orthonormé direct.",
                        "Relier le signe de u⃗·v⃗ à la nature de l'angle θ (aigu, droit, obtus).",
                        "Visualiser que l'ensemble des vecteurs orthogonaux à u⃗ forme un plan vectoriel.",
                    ],
                    'steps'      => [
                        'Déplacez la poignée 3D du vecteur v⃗ pour observer u⃗·v⃗ > 0 (cyan) puis u⃗·v⃗ < 0 (orange).',
                        'Ajustez v⃗ jusqu’à obtenir |u⃗·v⃗| < 0,05 pour déclencher le carré d’angle droit néon vert et le disque orthogonal.',
                        'Enregistrez 3 configurations (angle aigu, angle droit, angle obtus) puis concluez.',
                    ],
                    'formula'    => "u⃗ · v⃗ = xx' + yy' + zz' = ‖u⃗‖·‖v⃗‖·cos(θ)   ;   u⃗ ⊥ v⃗ ⇔ u⃗·v⃗ = 0",
                ],
                'is_active'           => true,
                'requires_assignment' => true,
                'target_level'        => '2ème Année Bac',
                'course_chapter'      => "La Géométrie dans l'espace",
            ],
            [
                'subject'             => 'math',
                'title'               => "Mission 2 — La Voile et le Mât (Plan, Normal & Distance)",
                'slug'                => 'math-2bac-espace-m2-plan-distance',
                'description'         => "Sous-expérience dédiée à l'équation cartésienne d'un plan (P): ax + by + cz + d = 0 : orientez le vecteur normal n⃗, translatez le plan via d et mesurez le rayon laser orthogonal [AH] entre A et son projeté H.",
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
                    'objectives' => [
                        "Interpréter géométriquement le vecteur normal n⃗(a, b, c) et le paramètre d de (P): ax + by + cz + d = 0.",
                        "Déterminer les coordonnées du projeté orthogonal H de A sur (P).",
                        "Appliquer la formule de distance d(A, (P)) = |ax_A + by_A + cz_A + d| / √(a² + b² + c²).",
                    ],
                    'steps'      => [
                        'Faites pivoter le vecteur normal n⃗(a, b, c) et observez comment le plan (P) reste perpendiculaire au mât.',
                        'Modifiez d et déplacez le point A en 3D tout en relevant d(A, (P)) et H.',
                        'Trouvez une position où A ∈ (P) (d(A, (P)) = 0) et enregistrez vos mesures.',
                    ],
                    'formula'    => "d(A, (P)) = |ax_A + by_A + cz_A + d| / √(a² + b² + c²)",
                ],
                'is_active'           => true,
                'requires_assignment' => true,
                'target_level'        => '2ème Année Bac',
                'course_chapter'      => "La Géométrie dans l'espace",
            ],
            [
                'subject'             => 'math',
                'title'               => "Mission 3 — Tir de Précision (Droite Paramétrique & Plan)",
                'slug'                => 'math-2bac-espace-m3-droite-plan',
                'description'         => "Sous-expérience dédiée à la représentation paramétrique d'une droite (D) et son intersection avec un plan (P) : évitez le piège u⃗ vs n⃗, testez (D) ∥ (P), (D) ⊥ (P) et atteignez le point d'impact exact I = (D) ∩ (P).",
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
                    'objectives' => [
                        "Distinguer les conditions analytiques de parallélisme ((D) ∥ (P) ⇔ u⃗·n⃗ = 0) et de perpendicularité ((D) ⊥ (P) ⇔ u⃗ colinéaire à n⃗).",
                        "Résoudre l'équation en t donnant les coordonnées du point d'intersection I = (D) ∩ (P).",
                    ],
                    'steps'      => [
                        'Ajustez le vecteur directeur u⃗(α, β, γ) pour rendre (D) parallèle au plan (P) (u⃗·n⃗ = 0).',
                        'Alignez ensuite u⃗ avec n⃗ pour rendre (D) perpendiculaire à (P).',
                        'Revenez à une droite sécante et faites varier t pour amener le point lumineux M(t) exactement sur I.',
                    ],
                    'formula'    => "(D) ∥ (P) ⇔ u⃗·n⃗ = 0   ;   (D) ⊥ (P) ⇔ u⃗ ∧ n⃗ = 0⃗",
                ],
                'is_active'           => true,
                'requires_assignment' => true,
                'target_level'        => '2ème Année Bac',
                'course_chapter'      => "La Géométrie dans l'espace",
            ],
            [
                'subject'             => 'math',
                'title'               => "Mission 4 — La Force Perpendiculaire (Produit Vectoriel & Aires)",
                'slug'                => 'math-2bac-espace-m4-produit-vectoriel',
                'description'         => "Sous-expérience dédiée au produit vectoriel AB⃗ ∧ AC⃗ : visualisez le vecteur normal qui jaillit perpendiculairement, la surface lumineuse du parallélogramme, l'aire du triangle ABC et l'effondrement lors de l'alignement des points.",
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
                    'objectives' => [
                        "Calculer les composantes du produit vectoriel n⃗ = AB⃗ ∧ AC⃗.",
                        "Relier ‖AB⃗ ∧ AC⃗‖ à l'aire du parallélogramme et ½‖AB⃗ ∧ AC⃗‖ à l'aire du triangle ABC.",
                        "Caractériser l'alignement de trois points A, B, C par AB⃗ ∧ AC⃗ = 0⃗.",
                    ],
                    'steps'      => [
                        'Déplacez B et C en 3D et observez comment le vecteur vert n⃗ = AB⃗ ∧ AC⃗ s’allonge avec l’aire.',
                        'Enregistrez 3 configurations distinctes (dont une d’aire triangulaire ≥ 4 u²).',
                        'Alignez A, B et C pour vérifier la disparition de n⃗ et l’alerte du Dr. Khawarizmi.',
                    ],
                    'formula'    => "Aire(Parallélogramme) = ‖AB⃗ ∧ AC⃗‖   ;   Aire(ABC) = ½ ‖AB⃗ ∧ AC⃗‖",
                ],
                'is_active'           => true,
                'requires_assignment' => true,
                'target_level'        => '2ème Année Bac',
                'course_chapter'      => "La Géométrie dans l'espace",
            ],
            [
                'subject'             => 'math',
                'title'               => "Mission 5 — Le Scanner Sphérique (Sphère, Plan & Droite — Boss Bac)",
                'slug'                => 'math-2bac-espace-m5-scanner-spherique',
                'description'         => "Sous-expérience Boss de l'Examen National : faites varier d du plan de coupe (P), le rayon R de la sphère (S)(Ω, R) et le laser (D) pour explorer tangence (d = R), cercle d'intersection (R² = d² + r²) et discriminant Δ droite-sphère.",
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
                    'objectives' => [
                        "Étudier les 3 positions relatives d'un plan et d'une sphère selon d(Ω, (P)) comparé à R.",
                        "Visualiser et appliquer Pythagore dans le triangle rectangle (ΩHM) : r = √(R² - d²).",
                        "Déterminer l'intersection droite-sphère à partir du discriminant Δ de At² + Bt + C = 0.",
                    ],
                    'steps'      => [
                        'Placez d pour obtenir une coupe circulaire (d < R) et relevez d, R et r = √(R² - d²).',
                        'Ajustez d pour atteindre la tangence exacte d(Ω, (P)) = R (halo doré pulsant au point H).',
                        'Modifiez la direction du laser (D) pour observer Δ > 0 (2 étincelles), Δ = 0 (1 point) et Δ < 0 (aucun impact).',
                    ],
                    'formula'    => "d = R (Tangence)  |  d < R ⇒ r = √(R² - d²)  |  Δ = B² - 4AC",
                ],
                'is_active'           => true,
                'requires_assignment' => true,
                'target_level'        => '2ème Année Bac',
                'course_chapter'      => "La Géométrie dans l'espace",
            ],
        ];

        foreach ($experiments as $item) {
            LabExperiment::firstOrCreate(
                ['slug' => $item['slug']],
                $item
            );
        }
    }
}
