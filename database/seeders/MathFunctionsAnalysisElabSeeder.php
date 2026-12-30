<?php

namespace Database\Seeders;

use App\Models\LabExperiment;
use Illuminate\Database\Seeder;

/**
 * Seeds the course-dedicated 3D E-Lab experiment & its 5 sub-experiments for:
 * - Professeur concerné : Mathématiques (`subject = 'math'`)
 * - Cours : Les Fonctions (Programme officiel marocain — 2ème Année Bac PC / SVT)
 * - Niveau concerné : 2ème Année Bac
 * - `requires_assignment = true` (visible uniquement au prof de Maths / Info / Admin,
 *   et débloqué pour les élèves uniquement lorsque le prof l'attribue à leur niveau).
 */
class MathFunctionsAnalysisElabSeeder extends Seeder
{
    public function run(): void
    {
        $experiments = [
            [
                'subject'             => 'math',
                'title'               => "Le Studio des Courbes : De la Limite au Volume (Parcours Complet)",
                'slug'                => 'math-2bac-fonctions-studio-courbes-3d',
                'description'         => "Laboratoire 3D interactif complet du programme d'Analyse et Fonctions (2ème Année Bac Maroc) : 5 ateliers progressifs (Continuité & TVI, Tangente & Branches infinies, Duel ln vs exp, Intégrale & Aires, Volume de révolution 3D) avec presets d'Examen National et mode Tableau Interactif (TBI).",
                'difficulty_level'    => 'advanced',
                'simulation_type'     => 'analysis_functions_3d',
                'default_parameters'  => [
                    'initial_workshop' => 1,
                    'lock_workshop'    => false,
                ],
                'instructions'        => [
                    'objectives'    => [
                        "Étudier la continuité en un point, appliquer le TVI et visualiser la courbe de la fonction réciproque par symétrie par rapport à y = x.",
                        "Relier dérivée première, dérivée seconde, concavité, point d'inflexion, point anguleux et branches infinies.",
                        "Comparer les croissances de ln(x), x^n et e^x au voisinage de +∞.",
                        "Distinguer intégrale algébrique et aire géométrique en u.a., et visualiser F(x) + C.",
                        "Calculer et visualiser en 3D le volume d'un solide de révolution autour de l'axe (Ox) en u.v.",
                    ],
                    'steps'         => [
                        "Explorez les 5 ateliers (A1 à A5) ou testez les fonctions classiques de l'Examen National dans la barre supérieure.",
                        "Sur écran interactif en classe, activez le bouton « Tableau TBI » pour agrandir les formules et les boutons tactiles - / +.",
                        "Enregistrez au moins une mesure représentative par atelier puis rédigez votre synthèse dans le compte-rendu.",
                    ],
                    'formula'       => "A = int_a^b |f(x)| dx (u.a.) ; V = pi int_a^b [f(x)]^2 dx (u.v.)",
                    'formula_latex' => "f(a)\\times f(b) < 0 \\;\\; ; \\;\\; (T):y=f'(x_0)(x-x_0)+f(x_0) \\;\\; ; \\;\\; \\mathcal{A}=\\int_a^b|f(x)|\\,dx \\;\\; ; \\;\\; \\mathcal{V}=\\pi\\int_a^b[f(x)]^2\\,dx",
                ],
                'is_active'           => true,
                'requires_assignment' => true,
                'target_level'        => '2ème Année Bac',
                'course_chapter'      => 'Les Fonctions',
            ],
            [
                'subject'             => 'math',
                'title'               => "Atelier 1 — Le Pont Continu et le Piège du TVI (Limites, Continuité & f⁻¹)",
                'slug'                => 'math-2bac-fonctions-a1-continuite-tvi',
                'description'         => "Sous-expérience dédiée à la continuité en un point, au Théorème des Valeurs Intermédiaires (TVI) et à la fonction réciproque : ajustez k pour souder la courbe, encadrez la racine α par a et b, puis faites pivoter le miroir 3D autour de y = x.",
                'difficulty_level'    => 'beginner',
                'simulation_type'     => 'analysis_functions_3d',
                'default_parameters'  => [
                    'initial_workshop' => 1,
                    'lock_workshop'    => true,
                    'preset'           => 'piecewise_k',
                    'param_k'          => -0.4,
                    'bound_a'          => -1.5,
                    'bound_b'          => 2.5,
                ],
                'instructions'        => [
                    'objectives'    => [
                        "Vérifier la condition de continuité en un point : limite à gauche = limite à droite = f(a).",
                        "Appliquer rigoureusement le TVI (continuité sur [a ; b], stricte monotonie et f(a) × f(b) < 0).",
                        "Construire la courbe représentative de la fonction réciproque par symétrie par rapport à la première bissectrice y = x.",
                    ],
                    'steps'         => [
                        "Observez la chute de la bille au point de rupture x = 1 puis ajustez k jusqu'à souder parfaitement le pont.",
                        "Déplacez les bornes a et b pour vérifier le signe de f(a) × f(b) et localiser la solution α.",
                        "Tirez le curseur Miroir 3D de 0° à 180° pour faire apparaître la courbe réciproque.",
                    ],
                    'formula'       => "lim_{x->a-} f(x) = lim_{x->a+} f(x) = f(a)",
                    'formula_latex' => "\\lim_{x\\to a^-} f(x) = \\lim_{x\\to a^+} f(x) = f(a) \\quad ; \\quad f(a)\\times f(b) < 0 \\implies \\exists!\\,\\alpha \\in ]a\\,;\\,b[",
                ],
                'is_active'           => true,
                'requires_assignment' => true,
                'target_level'        => '2ème Année Bac',
                'course_chapter'      => 'Les Fonctions',
            ],
            [
                'subject'             => 'math',
                'title'               => "Atelier 2 — Le Surf sur la Tangente (Dérivabilité, Concavité & Branches Infinies)",
                'slug'                => 'math-2bac-fonctions-a2-tangente-asymptotes',
                'description'         => "Sous-expérience dédiée à la dérivation, la concavité et les branches infinies : pilotez le surfeur sur le ruban 3D bicolore (Cyan convexe / Violet concave), repérez points anguleux et points d'inflexion, et activez la loupe « Voyage vers +∞ ».",
                'difficulty_level'    => 'intermediate',
                'simulation_type'     => 'analysis_functions_3d',
                'default_parameters'  => [
                    'initial_workshop' => 2,
                    'lock_workshop'    => true,
                    'preset'           => 'bac_x_exp',
                    'x0'               => 0,
                ],
                'instructions'        => [
                    'objectives'    => [
                        "Interpréter f'(x0) comme pente de la tangente au point d'abscisse x0 et repérer les points anguleux.",
                        "Relier le signe de f''(x) à la concavité de la courbe et identifier un point d'inflexion.",
                        "Observer à grande échelle les asymptotes (verticale, horizontale, oblique) et branches paraboliques.",
                    ],
                    'steps'         => [
                        "Déplacez x0 sur (x - 1)e^x puis sur le preset Inflexion pour déclencher le flash blanc au changement de concavité.",
                        "Sélectionnez |x - 1| + 0,5 et passez par x0 = 1 pour observer la non-dérivabilité (point anguleux).",
                        "Cliquez sur le bouton « +∞ » pour révéler les asymptotes et branches paraboliques.",
                    ],
                    'formula'       => "(T) : y = f'(x0)(x - x0) + f(x0)",
                    'formula_latex' => "(T) : y = f'(x_0)(x - x_0) + f(x_0) \\quad ; \\quad f'' > 0\\;\\text{(convexe)} \\;\\; ; \\;\\; f'' < 0\\;\\text{(concave)}",
                ],
                'is_active'           => true,
                'requires_assignment' => true,
                'target_level'        => '2ème Année Bac',
                'course_chapter'      => 'Les Fonctions',
            ],
            [
                'subject'             => 'math',
                'title'               => "Atelier 3 — Le Duel ln vs exp (Croissances Comparées & Symétrie)",
                'slug'                => 'math-2bac-fonctions-a3-duel-ln-exp',
                'description'         => "Sous-expérience dédiée aux fonctions logarithme et exponentielle : observez la course des 3 drones (ln(x), x^n, e^x), les rapports de croissance comparée, les bases log_a(x) / a^x et la symétrie parfaite par rapport à y = x.",
                'difficulty_level'    => 'intermediate',
                'simulation_type'     => 'analysis_functions_3d',
                'default_parameters'  => [
                    'initial_workshop' => 3,
                    'lock_workshop'    => true,
                    'duel_n'           => 1,
                    'duel_base'        => 2,
                ],
                'instructions'        => [
                    'objectives'    => [
                        "Maîtriser les limites usuelles de croissance comparée en +∞ : e^x / x^n et ln(x) / x^n.",
                        "Respecter le domaine strict de ln(x) : ]0 ; +∞[ (barrière x = 0).",
                        "Visualiser la symétrie entre les courbes de ln(x) et e^x par rapport à la droite y = x.",
                    ],
                    'steps'         => [
                        "Faites progresser x sur ]0 ; 20] pour n = 1, puis n = 2 et n = 3 en observant les deux quotients.",
                        "Modifiez la base a (a < 1 puis a > 1) pour observer le comportement de log_a(x) et a^x.",
                        "Activez la symétrie y = x et enregistrez 3 relevés comparatifs dans le tableau.",
                    ],
                    'formula'       => "lim_{x->+inf} e^x / x^n = +inf ; lim_{x->+inf} ln(x) / x^n = 0",
                    'formula_latex' => "\\lim_{x\\to+\\infty}\\dfrac{e^x}{x^n} = +\\infty \\quad ; \\quad \\lim_{x\\to+\\infty}\\dfrac{\\ln(x)}{x^n} = 0 \\quad (n \\in \\mathbb{N}^*)",
                ],
                'is_active'           => true,
                'requires_assignment' => true,
                'target_level'        => '2ème Année Bac',
                'course_chapter'      => 'Les Fonctions',
            ],
            [
                'subject'             => 'math',
                'title'               => "Atelier 4 — Le Sculpteur d'Aires (Primitives, Sommes de Riemann & Intégrale)",
                'slug'                => 'math-2bac-fonctions-a4-integrale-aires',
                'description'         => "Sous-expérience dédiée au calcul intégral : affinez les tranches 3D de Riemann (N de 4 à 200), faites glisser la primitive F(x) + C et basculez entre Intégrale signée (bleu + / rouge -) et Aire géométrique en u.a.",
                'difficulty_level'    => 'intermediate',
                'simulation_type'     => 'analysis_functions_3d',
                'default_parameters'  => [
                    'initial_workshop' => 4,
                    'lock_workshop'    => true,
                    'preset'           => 'inflection_cub',
                    'bound_a'          => -2.2,
                    'bound_b'          => 2.2,
                    'riemann_n'        => 24,
                ],
                'instructions'        => [
                    'objectives'    => [
                        "Observer la convergence des sommes de Riemann vers l'intégrale définie lorsque N augmente.",
                        "Comprendre que deux primitives d'une même fonction diffèrent d'une constante C.",
                        "Éviter le piège du signe en distinguant intégrale algébrique et aire géométrique en u.a.",
                    ],
                    'steps'         => [
                        "Faites varier N de 8 à 160 et comparez la somme des tranches à la valeur exacte.",
                        "Modifiez la constante C pour observer la translation verticale de la primitive F(x) + C.",
                        "Basculez en mode « Aire |f(x)| (u.a.) » pour voir les tranches négatives s'inverser vers le positif.",
                    ],
                    'formula'       => "A = int_a^b |f(x)| dx u.a.",
                    'formula_latex' => "\\int_a^b f(x)\\,dx = \\big[F(x)\\big]_a^b = F(b) - F(a) \\quad ; \\quad \\mathcal{A} = \\int_a^b |f(x)|\\,dx\\;\\text{u.a.}",
                ],
                'is_active'           => true,
                'requires_assignment' => true,
                'target_level'        => '2ème Année Bac',
                'course_chapter'      => 'Les Fonctions',
            ],
            [
                'subject'             => 'math',
                'title'               => "Atelier 5 — Le Tour à Potier 3D (Volume d'un Solide de Révolution — Examen National)",
                'slug'                => 'math-2bac-fonctions-a5-volume-revolution',
                'description'         => "Sous-expérience finale niveau Examen National : générez en 3D le solide de révolution autour de (Ox) de 0° à 360°, faites coulisser le disque élémentaire d'aire π[f(x)]² et vérifiez la formule du volume en u.v.",
                'difficulty_level'    => 'advanced',
                'simulation_type'     => 'analysis_functions_3d',
                'default_parameters'  => [
                    'initial_workshop' => 5,
                    'lock_workshop'    => true,
                    'preset'           => 'rev_sqrt',
                    'bound_a'          => 0,
                    'bound_b'          => 4,
                    'revolution_angle' => 120,
                ],
                'instructions'        => [
                    'objectives'    => [
                        "Visualiser la génération d'un solide de révolution par rotation de (Cf) autour de l'axe des abscisses (Ox).",
                        "Interpréter l'élément de volume dV = π[f(x)]² dx comme un disque élémentaire de rayon r = f(x).",
                        "Calculer le volume en unités de volume (u.v.) : V = π ∫_a^b [f(x)]² dx.",
                    ],
                    'steps'         => [
                        "Choisissez la courbe génératrice (√x, exponentielle ou polynôme) puis faites tourner θ jusqu'à 360°.",
                        "Faites coulisser le disque lumineux de a vers b pour observer r = f(x) et π r².",
                        "Pour f(x) = √x sur [0 ; 4], vérifiez que le volume vaut exactement 8π ≈ 25,13 u.v.",
                    ],
                    'formula'       => "V = pi * int_a^b [f(x)]^2 dx u.v.",
                    'formula_latex' => "\\mathcal{V} = \\pi \\int_a^b [f(x)]^2\\,dx\\;\\text{u.v.}",
                ],
                'is_active'           => true,
                'requires_assignment' => true,
                'target_level'        => '2ème Année Bac',
                'course_chapter'      => 'Les Fonctions',
            ],
        ];

        foreach ($experiments as $item) {
            $existing = LabExperiment::where('slug', $item['slug'])->first();
            if ($existing) {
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
