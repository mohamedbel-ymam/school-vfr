<?php

namespace Database\Seeders;

use App\Models\LabExperiment;
use Illuminate\Database\Seeder;

class LabExperimentSeeder extends Seeder
{
    public function run(): void
    {
        $experiments = [
            /* ===================== PHYSICS (3) ===================== */
            [
                'subject'          => 'physics',
                'title'            => "Loi d'Ohm & Caractéristique d'un Dipôle",
                'slug'             => 'physics-ohms-law-circuit',
                'description'      => "Explorez la relation linéaire U = R × I en faisant varier la tension du générateur et la résistance d'un conducteur ohmique. Relevez au moins 5 points (I, U) et vérifiez graphiquement la valeur de R.",
                'difficulty_level' => 'beginner',
                'simulation_type'  => 'ohms_law',
                'default_parameters' => [
                    'voltage_min'    => 0,
                    'voltage_max'    => 12,
                    'voltage_init'   => 6,
                    'resistance_ohm' => 100,
                    'resistance_min' => 10,
                    'resistance_max' => 1000,
                    'noise_percent'  => 0,
                ],
                'instructions' => [
                    'objectives' => [
                        "Mesurer l'intensité I (en mA) pour différentes tensions U (en V).",
                        'Tracer la caractéristique U = f(I) et déterminer son coefficient directeur.',
                        'Comparer la pente expérimentale à la résistance nominale R.',
                    ],
                    'steps' => [
                        'Réglez la résistance initiale R (ex. 100 Ω).',
                        'Faites varier la tension U de 0 V à 12 V par pas de 2 V.',
                        'Enregistrez chaque couple (I, U) dans le tableau de mesures.',
                        'Analysez la droite obtenue et rédigez votre conclusion.',
                    ],
                    'formula' => 'U = R · I',
                ],
                'is_active' => true,
            ],
            [
                'subject'          => 'physics',
                'title'            => "Balistique : Mouvement d'un Projectile",
                'slug'             => 'physics-projectile-motion',
                'description'      => "Simulez le lancer d'un projectile dans le champ de pesanteur uniforme. Étudiez l'influence de la vitesse initiale, de l'angle de tir et de la gravité sur la portée et la flèche de la trajectoire parabolique.",
                'difficulty_level' => 'intermediate',
                'simulation_type'  => 'projectile_motion',
                'default_parameters' => [
                    'initial_velocity_ms' => 20,
                    'velocity_min'        => 5,
                    'velocity_max'        => 50,
                    'angle_deg'           => 45,
                    'angle_min'           => 5,
                    'angle_max'           => 85,
                    'gravity_ms2'         => 9.81,
                    'initial_height_m'    => 0,
                ],
                'instructions' => [
                    'objectives' => [
                        "Identifier l'angle de tir qui maximise la portée horizontale.",
                        'Comparer la trajectoire théorique aux points relevés.',
                        "Mesurer le temps de vol et la hauteur maximale (flèche).",
                    ],
                    'steps' => [
                        'Fixez v₀ = 20 m/s et testez les angles 30°, 45° et 60°.',
                        'Relevez la portée X_max et la hauteur maximale Y_max pour chaque angle.',
                        'Vérifiez que deux angles complémentaires donnent la même portée.',
                    ],
                    'formula' => 'y(x) = -g / (2 v₀² cos²α) x² + x tan(α) + h₀',
                ],
                'is_active' => true,
            ],
            [
                'subject'          => 'physics',
                'title'            => 'Pendule Simple & Oscillations Mécaniques',
                'slug'             => 'physics-simple-pendulum',
                'description'      => "Analysez la période T d'un pendule simple en fonction de sa longueur L, de sa masse m et de l'intensité de la pesanteur g. Observez les échanges entre énergie cinétique et énergie potentielle.",
                'difficulty_level' => 'intermediate',
                'simulation_type'  => 'simple_pendulum',
                'default_parameters' => [
                    'length_m'       => 1.0,
                    'length_min'     => 0.2,
                    'length_max'     => 3.0,
                    'mass_kg'        => 0.5,
                    'initial_angle'  => 15,
                    'gravity_ms2'    => 9.81,
                    'damping'        => 0.0,
                ],
                'instructions' => [
                    'objectives' => [
                        "Vérifier l'isochronisme des petites oscillations.",
                        'Montrer que la période T ne dépend pas de la masse m.',
                        'Vérifier la relation T = 2π√(L/g) en traçant T² en fonction de L.',
                    ],
                    'steps' => [
                        'Mesurez la période T pour L = 0.5 m, 1.0 m, 1.5 m et 2.0 m.',
                        'Modifiez la masse m et constatez l’invariance de la période.',
                        'Calculez g expérimental à partir de la pente de T²(L).',
                    ],
                    'formula' => 'T = 2π √(L / g)',
                ],
                'is_active' => true,
            ],

            /* ===================== CHEMISTRY (3) ===================== */
            [
                'subject'          => 'chemistry',
                'title'            => 'Titrage Acide-Base & Courbe pH-métrique',
                'slug'             => 'chemistry-acid-base-titration',
                'description'      => "Réalisez un dosage pH-métrique d'un acide (fort ou faible) par une solution de soude (NaOH). Observez le saut de pH, repérez le volume équivalent V_E et déterminez la concentration inconnue C_A.",
                'difficulty_level' => 'intermediate',
                'simulation_type'  => 'acid_base_titration',
                'default_parameters' => [
                    'acid_type'        => 'strong', // strong | weak
                    'acid_pka'         => 4.75,
                    'acid_conc_mol_l'  => 0.10,
                    'acid_vol_ml'      => 20.0,
                    'base_conc_mol_l'  => 0.10,
                    'added_vol_ml'     => 0.0,
                    'max_burette_ml'   => 40.0,
                ],
                'instructions' => [
                    'objectives' => [
                        'Tracer la courbe pH = f(V_B) lors de l’ajout progressif de base.',
                        'Déterminer graphiquement le point d’équivalence (V_E, pH_E).',
                        'Calculer la concentration molaire C_A de la solution titrée.',
                    ],
                    'steps' => [
                        'Ajoutez la base par paliers de 2 mL, puis resserrez à 0.5 mL près du saut de pH.',
                        'Enregistrez au moins 10 mesures (V_B, pH).',
                        'Déduisez C_A = (C_B × V_E) / V_A et concluez sur la nature de l’acide.',
                    ],
                    'formula' => 'C_A · V_A = C_B · V_E',
                ],
                'is_active' => true,
            ],
            [
                'subject'          => 'chemistry',
                'title'            => 'Loi des Gaz Parfaits (PV = nRT)',
                'slug'             => 'chemistry-ideal-gas-law',
                'description'      => "Manipulez une enceinte thermostatée à piston mobile pour explorer les lois de Boyle-Mariotte (P vs V), de Charles (V vs T) et d'Avogadro (V vs n) à l'échelle macroscopique et particulaire.",
                'difficulty_level' => 'beginner',
                'simulation_type'  => 'ideal_gas_law',
                'default_parameters' => [
                    'moles_n'         => 1.0,
                    'moles_min'       => 0.2,
                    'moles_max'       => 5.0,
                    'temperature_k'   => 300,
                    'temp_min_k'      => 150,
                    'temp_max_k'      => 600,
                    'volume_l'        => 24.6,
                    'volume_min_l'    => 5.0,
                    'volume_max_l'    => 50.0,
                    'gas_constant_r'  => 0.08206,
                ],
                'instructions' => [
                    'objectives' => [
                        'Vérifier la proportionnalité inverse entre P et V à température constante.',
                        'Vérifier la proportionnalité entre P et T à volume constant.',
                        'Retrouver expérimentalement la constante R des gaz parfaits.',
                    ],
                    'steps' => [
                        'Fixez n = 1 mol et T = 300 K, puis faites varier le volume V.',
                        'Enregistrez les couples (V, P) et calculez le produit P × V.',
                        'Augmentez la température T et observez l’évolution de la pression.',
                    ],
                    'formula' => 'P · V = n · R · T',
                ],
                'is_active' => true,
            ],
            [
                'subject'          => 'chemistry',
                'title'            => 'Cinétique Chimique & Temps de Demi-Réaction',
                'slug'             => 'chemistry-reaction-kinetics',
                'description'      => "Étudiez la vitesse d'une réaction chimique d'ordre 1 ou 2 en faisant varier la température, la concentration initiale des réactifs et la présence d'un catalyseur. Déterminez t_{1/2}.",
                'difficulty_level' => 'advanced',
                'simulation_type'  => 'reaction_kinetics',
                'default_parameters' => [
                    'initial_conc_mol_l' => 0.50,
                    'temperature_c'      => 25,
                    'temp_min_c'         => 10,
                    'temp_max_c'         => 80,
                    'activation_energy'  => 50,
                    'catalyst_enabled'   => false,
                    'reaction_order'     => 1,
                ],
                'instructions' => [
                    'objectives' => [
                        'Suivre la décroissance exponentielle [A](t) au cours du temps.',
                        'Mesurer le temps de demi-réaction t_{1/2} à différentes températures.',
                        'Quantifier l’effet d’un catalyseur sur la vitesse initiale.',
                    ],
                    'steps' => [
                        'Lancez la réaction à 25°C sans catalyseur et notez t_{1/2}.',
                        'Répétez l’expérience à 50°C puis avec le catalyseur activé.',
                        'Comparez les vitesses initiales et rédigez votre interprétation.',
                    ],
                    'formula' => '[A](t) = [A]₀ · e^(-k·t),  t_{1/2} = ln(2) / k',
                ],
                'is_active' => true,
            ],

            /* ===================== MATHEMATICS (3) ===================== */
            [
                'subject'          => 'math',
                'title'            => 'Explorateur de Fonctions, Tangentes & Dérivées',
                'slug'             => 'math-function-derivative-explorer',
                'description'      => "Visualisez simultanément une fonction f(x), sa tangente dynamique au point d'abscisse x₀ et sa courbe dérivée f'(x). Explorez les extremums locaux, la convexité et les variations.",
                'difficulty_level' => 'intermediate',
                'simulation_type'  => 'function_grapher',
                'default_parameters' => [
                    'preset'          => 'cubic', // quadratic | cubic | sine | exp
                    'coeff_a'         => 1,
                    'coeff_b'         => -3,
                    'coeff_c'         => 0,
                    'coeff_d'         => 2,
                    'tangent_x'       => 1.0,
                    'x_min'           => -5,
                    'x_max'           => 5,
                    'show_derivative' => true,
                ],
                'instructions' => [
                    'objectives' => [
                        "Relier le signe de f'(x) au sens de variation de f(x).",
                        'Repérer les tangentes horizontales où f\'(x₀) = 0.',
                        'Déterminer l’équation réduite y = f\'(x₀)(x - x₀) + f(x₀).',
                    ],
                    'steps' => [
                        'Déplacez le curseur x₀ le long de la courbe f(x) = x³ - 3x + 2.',
                        'Relevez les points où la pente de la tangente s’annule.',
                        'Complétez le tableau de variations dans votre conclusion.',
                    ],
                    'formula' => "T: y = f'(x₀)(x - x₀) + f(x₀)",
                ],
                'is_active' => true,
            ],
            [
                'subject'          => 'math',
                'title'            => 'Trinôme du Second Degré & Discriminant Δ',
                'slug'             => 'math-quadratic-parabola-explorer',
                'description'      => "Faites varier dynamiquement les coefficients a, b et c de f(x) = ax² + bx + c. Observez l'impact sur l'orientation de la parabole, le sommet S(α, β), le discriminant Δ et le nombre de racines réelles.",
                'difficulty_level' => 'beginner',
                'simulation_type'  => 'quadratic_explorer',
                'default_parameters' => [
                    'coeff_a' => 1,
                    'coeff_b' => -2,
                    'coeff_c' => -3,
                    'x_min'   => -10,
                    'x_max'   => 10,
                ],
                'instructions' => [
                    'objectives' => [
                        'Relier le signe du discriminant Δ au nombre d’intersections avec l’axe des abscisses.',
                        'Identifier les coordonnées du sommet S(-b/2a, f(-b/2a)).',
                        'Étudier le signe du trinôme selon le signe de a et Δ.',
                    ],
                    'steps' => [
                        'Testez trois configurations : Δ > 0, Δ = 0 et Δ < 0.',
                        'Enregistrez (a, b, c, Δ, racines) pour chaque cas.',
                        'Expliquez géométriquement le rôle de chaque coefficient.',
                    ],
                    'formula' => 'Δ = b² - 4ac,   x = (-b ± √Δ) / (2a)',
                ],
                'is_active' => true,
            ],
            [
                'subject'          => 'math',
                'title'            => 'Cercle Trigonométrique & Fonctions Sinus / Cosinus',
                'slug'             => 'math-trigonometry-unit-circle',
                'description'      => "Parcourez le cercle trigonométrique de rayon 1 en degrés et en radians. Observez en direct les projections cos(θ), sin(θ), tan(θ) ainsi que le tracé déroulé des courbes sinusoïdales.",
                'difficulty_level' => 'beginner',
                'simulation_type'  => 'trigonometry_unit_circle',
                'default_parameters' => [
                    'angle_deg'      => 30,
                    'amplitude'      => 1,
                    'frequency'      => 1,
                    'phase_rad'      => 0,
                    'show_tangent'   => true,
                    'show_waveforms' => true,
                ],
                'instructions' => [
                    'objectives' => [
                        'Retrouver les valeurs remarquables pour 0, π/6, π/4, π/3, π/2.',
                        'Vérifier la relation fondamentale cos²(θ) + sin²(θ) = 1.',
                        'Observer la périodicité 2π et les symétries des fonctions sin et cos.',
                    ],
                    'steps' => [
                        'Positionnez le point M sur les angles remarquables du premier quadrant.',
                        'Enregistrez cos(θ), sin(θ) et vérifiez cos²(θ) + sin²(θ).',
                        'Comparez les valeurs dans les quatre quadrants du cercle.',
                    ],
                    'formula' => 'cos²(θ) + sin²(θ) = 1',
                ],
                'is_active' => true,
            ],
        ];

        foreach ($experiments as $exp) {
            LabExperiment::updateOrCreate(
                ['slug' => $exp['slug']],
                $exp
            );
        }
    }
}
