<?php

namespace Database\Seeders;

use App\Models\LabExperiment;
use Illuminate\Database\Seeder;

class LabExperimentSeeder extends Seeder
{
    public function run(): void
    {
        $experiments = [
            /* =====================================================================
             * A. MATHÉMATIQUES (10 expériences)
             * ===================================================================== */
            [
                'subject'            => 'math',
                'title'              => 'Étude de fonctions & Dérivées',
                'slug'               => 'math-function-derivative-explorer',
                'description'        => "Visualisez simultanément une fonction f(x), sa tangente mobile au point d'abscisse x₀ et sa dérivée f'(x). Repérez les extremums locaux, les points d'inflexion et les intervalles de monotonie.",
                'difficulty_level'   => 'intermediate',
                'simulation_type'    => 'function_grapher',
                'default_parameters' => [
                    'expression'      => 'x^3 - 3*x',
                    'tangent_x'       => 1.0,
                    'show_derivative' => true,
                    'show_integral'   => false,
                ],
                'instructions'       => [
                    'objectives' => [
                        "Relier le signe de la dérivée f'(x) au sens de variation de f(x).",
                        "Identifier les extremums locaux où la tangente est horizontale (f'(x₀) = 0).",
                        "Déterminer l'équation réduite de la tangente y = f'(x₀)(x - x₀) + f(x₀).",
                    ],
                    'steps'      => [
                        'Choisissez une fonction f(x) (ex. x³ - 3x) ou saisissez votre propre expression.',
                        'Déplacez le curseur x₀ le long de la courbe et observez la pente de la tangente.',
                        'Enregistrez au moins 5 points remarquables (x₀, f(x₀), f\'(x₀)) dans le tableau.',
                        'Dressez le tableau de variations complet dans votre conclusion.',
                    ],
                    'formula'    => "T : y = f'(x₀)(x - x₀) + f(x₀)",
                ],
                'is_active'          => true,
            ],
            [
                'subject'            => 'math',
                'title'              => 'Intégrales & Sommes de Riemann',
                'slug'               => 'math-riemann-integrals',
                'description'        => "Approchez l'aire algébrique sous une courbe ∫ₐᵇ f(x) dx par des rectangles à gauche, à droite ou au point milieu. Observez la convergence vers l'intégrale exacte lorsque le nombre de subdivisions n augmente.",
                'difficulty_level'   => 'intermediate',
                'simulation_type'    => 'riemann_integral',
                'default_parameters' => [
                    'expression'    => '0.25*x^2 + 1',
                    'a'             => 0,
                    'b'             => 4,
                    'n'             => 8,
                    'method'        => 'mid',
                    'show_integral' => true,
                ],
                'instructions'       => [
                    'objectives' => [
                        "Comprendre l'interprétation géométrique de l'intégrale définie comme aire algébrique.",
                        'Comparer les sommes de Riemann à gauche, à droite et au point milieu.',
                        'Évaluer la vitesse de convergence lorsque le nombre de rectangles n augmente.',
                    ],
                    'steps'      => [
                        'Fixez les bornes [a, b] = [0, 4] pour f(x) = 0,25x² + 1.',
                        'Testez n = 4, 8, 16, 32 et 60 subdivisions avec la méthode à gauche puis au milieu.',
                        "Enregistrez l'approximation Sₙ et l'erreur absolue par rapport à l'intégrale exacte.",
                        'Concluez sur la méthode la plus précise à n fixé.',
                    ],
                    'formula'    => '∫ₐᵇ f(x) dx = lim (n→∞) Σ f(xᵢ) · Δx',
                ],
                'is_active'          => true,
            ],
            [
                'subject'            => 'math',
                'title'              => 'Cercle trigonométrique',
                'slug'               => 'math-trigonometry-unit-circle',
                'description'        => "Parcourez le cercle trigonométrique en degrés et en radians. Visualisez en temps réel les projections cos(θ), sin(θ) et tan(θ) synchronisées avec les courbes sinusoïdales déroulées.",
                'difficulty_level'   => 'beginner',
                'simulation_type'    => 'trigonometry_unit_circle',
                'default_parameters' => [
                    'angle_deg'      => 30,
                    'show_tangent'   => true,
                    'show_waveforms' => true,
                ],
                'instructions'       => [
                    'objectives' => [
                        'Retrouver les valeurs remarquables de cos(θ), sin(θ) et tan(θ) pour 0, π/6, π/4, π/3, π/2.',
                        'Vérifier la relation fondamentale cos²(θ) + sin²(θ) = 1.',
                        'Observer la périodicité 2π et les symétries entre les quatre quadrants.',
                    ],
                    'steps'      => [
                        'Placez l’angle θ successivement sur 0°, 30°, 45°, 60°, 90° et 180°.',
                        'Enregistrez chaque couple (θ, sin θ, cos θ, tan θ) dans le tableau.',
                        'Observez le déphasage de π/2 entre les courbes sinus et cosinus.',
                    ],
                    'formula'    => 'cos²(θ) + sin²(θ) = 1   ;   tan(θ) = sin(θ) / cos(θ)',
                ],
                'is_active'          => true,
            ],
            [
                'subject'            => 'math',
                'title'              => 'Nombres complexes & Transformations',
                'slug'               => 'math-complex-numbers',
                'description'        => "Placez un nombre complexe z = a + ib dans le plan d'Argand. Observez sa forme trigonométrique r·e^(iθ) et appliquez des rotations, homothéties, translations ou conjugaisons.",
                'difficulty_level'   => 'intermediate',
                'simulation_type'    => 'complex_numbers',
                'default_parameters' => [
                    're'             => 2.0,
                    'im'             => 1.5,
                    'rot_deg'        => 45,
                    'scale'          => 1.2,
                    'tx'             => 0.5,
                    'ty'             => 0.0,
                    'transform_type' => 'rotation',
                ],
                'instructions'       => [
                    'objectives' => [
                        "Passer de la forme algébrique z = a + ib à la forme exponentielle z = |z|·e^(iθ).",
                        "Interpréter géométriquement la multiplication par e^(iα) comme une rotation d'angle α.",
                        "Visualiser l'effet d'une translation z + b et d'une homothétie k·z.",
                    ],
                    'steps'      => [
                        'Réglez la partie réelle a et la partie imaginaire b du point M(z).',
                        'Appliquez une rotation d’angle α = 90° et vérifiez que z\' = i·z.',
                        'Enregistrez le module |z|, l’argument θ et l’image z\' pour 5 transformations.',
                    ],
                    'formula'    => "z = a + ib = r·e^(iθ)  ;  |z| = √(a² + b²)",
                ],
                'is_active'          => true,
            ],
            [
                'subject'            => 'math',
                'title'              => 'Suites numériques & Convergence',
                'slug'               => 'math-numerical-sequences',
                'description'        => "Construisez graphiquement les termes d'une suite récurrente uₙ₊₁ = f(uₙ) en escalier ou en escargot grâce à la première bissectrice y = x. Étudiez les points fixes et les critères de convergence.",
                'difficulty_level'   => 'intermediate',
                'simulation_type'    => 'numerical_sequences',
                'default_parameters' => [
                    'preset' => 'affine',
                    'u0'     => 0.5,
                    'param'  => 0.65,
                    'steps'  => 14,
                ],
                'instructions'       => [
                    'objectives' => [
                        'Lire graphiquement les premiers termes u₀, u₁, u₂, ... sur le diagramme en toile d’araignée.',
                        'Identifier le point fixe ℓ vérifiant f(ℓ) = ℓ.',
                        'Distinguer convergence monotone (escalier), convergence alternée (escargot) et divergence.',
                    ],
                    'steps'      => [
                        'Sélectionnez la suite arithmético-géométrique uₙ₊₁ = a·uₙ + 1 avec a = 0,65.',
                        'Faites varier a entre -1,2 et 1,2 et observez le changement de comportement.',
                        'Enregistrez la limite observée et comparez-la au point fixe théorique ℓ.',
                    ],
                    'formula'    => 'uₙ₊₁ = f(uₙ)  ;  si uₙ → ℓ alors f(ℓ) = ℓ',
                ],
                'is_active'          => true,
            ],
            [
                'subject'            => 'math',
                'title'              => 'Probabilités & Loi Normale / Binomiale',
                'slug'               => 'math-probability-distributions',
                'description'        => "Comparez l'histogramme d'une loi binomiale B(n, p) à la courbe en cloche de la loi normale N(μ, σ²). Calculez les probabilités d'intervalle et vérifiez la règle des 68-95-99,7 %.",
                'difficulty_level'   => 'intermediate',
                'simulation_type'    => 'probability_distributions',
                'default_parameters' => [
                    'mode'  => 'both',
                    'n'     => 25,
                    'p'     => 0.5,
                    'mu'    => 12.5,
                    'sigma' => 2.5,
                    'k_min' => 10,
                    'k_max' => 15,
                ],
                'instructions'       => [
                    'objectives' => [
                        "Observer l'approximation de la loi binomiale B(n, p) par N(np, np(1-p)).",
                        "Interpréter l'espérance μ comme centre de symétrie et σ comme dispersion.",
                        'Calculer P(k₁ ≤ X ≤ k₂) à partir de la surface colorée sous la distribution.',
                    ],
                    'steps'      => [
                        'Augmentez progressivement n de 5 à 40 avec p = 0,5 et observez la convergence vers la cloche.',
                        'Mesurez P(μ - σ ≤ X ≤ μ + σ) et P(μ - 2σ ≤ X ≤ μ + 2σ).',
                        'Enregistrez vos relevés pour plusieurs valeurs de p (0,2 ; 0,5 ; 0,8).',
                    ],
                    'formula'    => 'μ = n·p  ;  σ = √(n·p·(1 - p))',
                ],
                'is_active'          => true,
            ],
            [
                'subject'            => 'math',
                'title'              => 'Géométrie vectorielle 2D & Produit scalaire',
                'slug'               => 'math-vectors-dot-product',
                'description'        => "Manipulez deux vecteurs u⃗ et v⃗ dans le plan orthonormé. Observez la projection orthogonale, le calcul du produit scalaire u⃗·v⃗, l'angle θ entre les vecteurs et la condition d'orthogonalité.",
                'difficulty_level'   => 'beginner',
                'simulation_type'    => 'vectors_dot_product',
                'default_parameters' => [
                    'ux' => 3.5,
                    'uy' => 1.5,
                    'vx' => 1.0,
                    'vy' => 3.0,
                ],
                'instructions'       => [
                    'objectives' => [
                        'Vérifier l’égalité u⃗·v⃗ = x_u·x_v + y_u·y_v = ||u⃗||·||v⃗||·cos(θ).',
                        'Visualiser la projection orthogonale de v⃗ sur la droite portée par u⃗.',
                        'Repérer géométriquement la condition d’orthogonalité u⃗·v⃗ = 0.',
                    ],
                    'steps'      => [
                        'Faites varier les coordonnées de u⃗ et v⃗ pour obtenir un produit scalaire positif, nul puis négatif.',
                        'Enregistrez les normes, l’angle θ et le produit scalaire pour 5 configurations.',
                        'Expliquez le signe de u⃗·v⃗ en fonction de la nature de l’angle (aigu, droit, obtus).',
                    ],
                    'formula'    => 'u⃗·v⃗ = xᵤxᵥ + yᵤyᵥ = ||u⃗||·||v⃗||·cos(θ)',
                ],
                'is_active'          => true,
            ],
            [
                'subject'            => 'math',
                'title'              => 'Résolution graphique de systèmes linéaires',
                'slug'               => 'math-linear-systems',
                'description'        => "Représentez deux équations linéaires a₁x + b₁y = c₁ et a₂x + b₂y = c₂ sous forme de droites. Calculez le déterminant D et identifiez solution unique, droites parallèles ou confondues.",
                'difficulty_level'   => 'beginner',
                'simulation_type'    => 'linear_systems',
                'default_parameters' => [
                    'a1' => 1,
                    'b1' => 1,
                    'c1' => 4,
                    'a2' => 2,
                    'b2' => -1,
                    'c2' => 2,
                ],
                'instructions'       => [
                    'objectives' => [
                        'Relier la position relative de deux droites au nombre de solutions du système.',
                        'Calculer le déterminant D = a₁b₂ - a₂b₁ et interpréter le cas D = 0.',
                        'Vérifier graphiquement les formules de Cramer (x = Dₓ/D, y = Dᵧ/D).',
                    ],
                    'steps'      => [
                        'Résolvez le système initial et vérifiez les coordonnées du point d’intersection.',
                        'Ajustez les coefficients pour rendre les deux droites strictement parallèles (D = 0).',
                        'Enregistrez un exemple de chaque cas : unique solution, aucune solution, infinité de solutions.',
                    ],
                    'formula'    => 'D = a₁b₂ - a₂b₁  ;  x = (c₁b₂ - c₂b₁) / D',
                ],
                'is_active'          => true,
            ],
            [
                'subject'            => 'math',
                'title'              => 'Sections coniques',
                'slug'               => 'math-conic-sections',
                'description'        => "Explorez les trois familles de coniques : ellipse, parabole et hyperbole. Modifiez les demi-axes a et b pour observer les foyers F₁/F₂, les asymptotes et l'évolution de l'excentricité e.",
                'difficulty_level'   => 'advanced',
                'simulation_type'    => 'conic_sections',
                'default_parameters' => [
                    'conic_type' => 'ellipse',
                    'a'          => 3.5,
                    'b'          => 2.2,
                    'p'          => 1.5,
                ],
                'instructions'       => [
                    'objectives' => [
                        'Classer une conique selon son excentricité : cercle (e = 0), ellipse (0 < e < 1), parabole (e = 1), hyperbole (e > 1).',
                        'Repérer la distance focale c et les coordonnées des foyers F₁ et F₂.',
                        'Visualiser les asymptotes y = ±(b/a)x de l’hyperbole.',
                    ],
                    'steps'      => [
                        'Pour une ellipse, faites tendre b vers a et constatez que e → 0 (cercle).',
                        'Passez en mode hyperbole et étudiez l’influence du rapport b/a sur les asymptotes.',
                        'Enregistrez (type, a, b, c, e) pour 5 coniques distinctes.',
                    ],
                    'formula'    => 'Ellipse : x²/a² + y²/b² = 1  ;  e = c / a',
                ],
                'is_active'          => true,
            ],
            [
                'subject'            => 'math',
                'title'              => 'Équations différentielles du 1er ordre',
                'slug'               => 'math-differential-equations',
                'description'        => "Visualisez le champ de tangentes d'une équation différentielle y' = F(x, y) et tracez la courbe intégrale passant par une condition initiale (x₀, y₀) par intégration de Runge-Kutta.",
                'difficulty_level'   => 'advanced',
                'simulation_type'    => 'differential_equations',
                'default_parameters' => [
                    'ode_type' => 'linear',
                    'k'        => -0.6,
                    'carrying' => 4.0,
                    'x0'       => 0.0,
                    'y0'       => 2.5,
                ],
                'instructions'       => [
                    'objectives' => [
                        "Lire le champ de directions (pentes) associé à y' = F(x, y).",
                        'Observer comment la condition initiale (x₀, y₀) sélectionne une unique courbe solution.',
                        'Comparer croissance/décroissance exponentielle et modèle logistique (capacité limite K).',
                    ],
                    'steps'      => [
                        'Testez y\' = k·y avec k < 0 puis k > 0 et relevez la valeur y(2).',
                        'Passez au modèle logistique y\' = r·y·(1 - y/K) et observez l’asymptote horizontale y = K.',
                        'Enregistrez plusieurs conditions initiales (x₀, y₀) et décrivez le comportement asymptotique.',
                    ],
                    'formula'    => "y' = k·y  ⇒  y(x) = y₀·e^(k(x - x₀))",
                ],
                'is_active'          => true,
            ],

            /* =====================================================================
             * B. PHYSIQUE (10 expériences)
             * ===================================================================== */
            [
                'subject'            => 'physics',
                'title'              => 'Mouvement de projectile & Cinématique',
                'slug'               => 'physics-projectile-motion',
                'description'        => "Simulez le lancer d'un projectile dans un champ de pesanteur uniforme avec ou sans frottements aérodynamiques. Étudiez la portée, la flèche, le temps de vol et les vecteurs vitesse.",
                'difficulty_level'   => 'intermediate',
                'simulation_type'    => 'projectile_motion',
                'default_parameters' => [
                    'initial_velocity_ms' => 24,
                    'angle_deg'           => 45,
                    'gravity_ms2'         => 9.81,
                    'initial_height_m'    => 0,
                ],
                'instructions'       => [
                    'objectives' => [
                        "Déterminer l'angle de tir maximisant la portée horizontale en absence de frottements.",
                        'Comparer la trajectoire parabolique théorique à la trajectoire avec résistance de l’air.',
                        'Décomposer le vecteur vitesse v⃗ en vₓ (constant dans le vide) et vᵧ.',
                    ],
                    'steps'      => [
                        'Fixez v₀ = 24 m/s sur Terre (g = 9,81 m/s²) et testez 30°, 45° et 60°.',
                        'Relevez la portée X_max et la flèche Y_max pour chaque angle.',
                        'Activez les frottements de l’air et observez l’asymétrie de la trajectoire.',
                    ],
                    'formula'    => 'y(x) = -g·x² / (2 v₀² cos²α) + x·tan(α)',
                ],
                'is_active'          => true,
            ],
            [
                'subject'            => 'physics',
                'title'              => 'Pendule simple & Oscillations harmoniques',
                'slug'               => 'physics-simple-pendulum',
                'description'        => "Étudiez un pendule simple en faisant varier la longueur L, la masse m, l'angle initial et l'amortissement. Suivez en direct les transferts entre énergie cinétique Ec et énergie potentielle Ep.",
                'difficulty_level'   => 'intermediate',
                'simulation_type'    => 'simple_pendulum',
                'default_parameters' => [
                    'length_m'      => 1.2,
                    'mass_kg'       => 0.5,
                    'initial_angle' => 20,
                    'gravity_ms2'   => 9.81,
                    'damping'       => 0.02,
                ],
                'instructions'       => [
                    'objectives' => [
                        'Vérifier la loi T = 2π√(L/g) et l’indépendance de la période par rapport à la masse m.',
                        'Visualiser la conservation de l’énergie mécanique sans amortissement.',
                        'Observer la décroissance exponentielle de l’amplitude avec frottements.',
                    ],
                    'steps'      => [
                        'Mesurez la période T pour L = 0,5 m ; 1,0 m ; 1,5 m et 2,0 m.',
                        'Doublez la masse m et vérifiez que la période reste identique.',
                        'Activez l’amortissement et observez le régime pseudo-périodique.',
                    ],
                    'formula'    => 'T = 2π √(L / g)   ;   Em = Ec + Ep',
                ],
                'is_active'          => true,
            ],
            [
                'subject'            => 'physics',
                'title'              => "Circuit RC (Charge et décharge d'un condensateur)",
                'slug'               => 'physics-rc-circuit',
                'description'        => "Pilotez un interrupteur entre charge et décharge d'un condensateur C à travers un résistor R. Mesurez la constante de temps τ = R·C et visualisez la tension u_C(t) sur un oscilloscope virtuel.",
                'difficulty_level'   => 'intermediate',
                'simulation_type'    => 'rc_circuit',
                'default_parameters' => [
                    'emf_v'          => 10,
                    'resistance_kohm' => 10,
                    'capacitance_uf' => 220,
                    'phase'          => 'charge',
                ],
                'instructions'       => [
                    'objectives' => [
                        'Déterminer graphiquement la constante de temps τ = R·C (u_C(τ) = 0,63·E en charge).',
                        'Vérifier que le régime permanent est atteint à t ≈ 5τ (99,3 %).',
                        'Observer l’évolution exponentielle du courant i(t) lors de la charge et de la décharge.',
                    ],
                    'steps'      => [
                        'Réglez E = 10 V, R = 10 kΩ et C = 220 µF (τ = 2,2 s) en mode Charge.',
                        'Enregistrez u_C(t) à t = 0, τ, 2τ, 3τ et 5τ.',
                        'Basculez en mode Décharge et vérifiez que u_C(τ) = 0,37·E.',
                    ],
                    'formula'    => 'τ = R·C  ;  Charge : u_C(t) = E(1 - e^(-t/τ))',
                ],
                'is_active'          => true,
            ],
            [
                'subject'            => 'physics',
                'title'              => "Loi d'Ohm & Circuits série/parallèle",
                'slug'               => 'physics-ohms-law-circuit',
                'description'        => "Assemblez un générateur de tension réglable et des dipôles ohmiques. Relevez la tension U et l'intensité I au voltmètre et à l'ampèremètre virtuels pour tracer la caractéristique U = f(I).",
                'difficulty_level'   => 'beginner',
                'simulation_type'    => 'ohms_law',
                'default_parameters' => [
                    'voltage_init'   => 6,
                    'resistance_ohm' => 150,
                ],
                'instructions'       => [
                    'objectives' => [
                        "Vérifier la loi d'Ohm U = R × I et tracer la caractéristique linéaire U = f(I).",
                        'Calculer la puissance électrique dissipée par effet Joule P = U × I.',
                        'Comparer le courant circulant pour différentes valeurs de résistance.',
                    ],
                    'steps'      => [
                        'Fixez la résistance R = 150 Ω.',
                        'Faites varier la tension U de 2 V à 12 V et enregistrez chaque couple (I, U).',
                        'Vérifiez que le rapport U / I est constant et égal à R.',
                    ],
                    'formula'    => 'U = R · I   ;   P = U · I = R · I²',
                ],
                'is_active'          => true,
            ],
            [
                'subject'            => 'physics',
                'title'              => 'Optique géométrique : Lentilles minces',
                'slug'               => 'physics-thin-lenses',
                'description'        => "Tracez les trois rayons caractéristiques à travers une lentille convergente ou divergente. Déplacez l'objet AB pour observer la formation d'une image réelle renversée ou virtuelle droite.",
                'difficulty_level'   => 'intermediate',
                'simulation_type'    => 'thin_lenses',
                'default_parameters' => [
                    'lens_type'     => 'converging',
                    'focal_cm'      => 12,
                    'object_dist_cm' => 24,
                    'object_h_cm'   => 4,
                ],
                'instructions'       => [
                    'objectives' => [
                        "Vérifier la relation de conjugaison de Descartes : 1/OA' - 1/OA = 1/f'.",
                        "Calculer le grandissement γ = A'B'/AB = OA'/OA.",
                        "Distinguer image réelle renversée (|OA| > f') et loupe/image virtuelle (|OA| < f').",
                    ],
                    'steps'      => [
                        "En mode lentille convergente (f' = 12 cm), placez l’objet à 2f' = 24 cm et vérifiez γ = -1.",
                        "Rapprochez l’objet à 8 cm (< f') et observez l’image virtuelle agrandie.",
                        'Passez en lentille divergente et constatez que l’image reste toujours virtuelle et droite.',
                    ],
                    'formula'    => "1/OA' - 1/OA = 1/f'   ;   γ = OA' / OA",
                ],
                'is_active'          => true,
            ],
            [
                'subject'            => 'physics',
                'title'              => 'Réfraction & Lois de Snell-Descartes',
                'slug'               => 'physics-snell-refraction',
                'description'        => "Dirigez un faisceau laser à l'interface de deux milieux d'indices n₁ et n₂ (air, eau, verre, diamant). Mesurez les angles d'incidence et de réfraction et déclenchez la réflexion totale interne.",
                'difficulty_level'   => 'beginner',
                'simulation_type'    => 'snell_refraction',
                'default_parameters' => [
                    'n1'          => 1.00,
                    'n2'          => 1.50,
                    'angle_i_deg' => 40,
                ],
                'instructions'       => [
                    'objectives' => [
                        'Vérifier la 2e loi de Snell-Descartes : n₁·sin(i₁) = n₂·sin(i₂).',
                        "Déterminer l'angle limite i_lim = arcsin(n₂/n₁) lorsque n₁ > n₂.",
                        'Observer le phénomène de réflexion totale utilisé dans les fibres optiques.',
                    ],
                    'steps'      => [
                        'Réglez n₁ = 1,00 (air) et n₂ = 1,50 (verre), puis relevez i₂ pour i₁ = 15°, 30°, 45°, 60°.',
                        'Inversez les milieux (n₁ = 1,50 ; n₂ = 1,00) et augmentez i₁ jusqu’à la disparition du rayon réfracté.',
                        'Comparez l’angle limite mesuré à arcsin(1 / 1,50) ≈ 41,8°.',
                    ],
                    'formula'    => 'n₁ · sin(i₁) = n₂ · sin(i₂)   ;   sin(i_lim) = n₂ / n₁',
                ],
                'is_active'          => true,
            ],
            [
                'subject'            => 'physics',
                'title'              => 'Ondes mécaniques & Interférences',
                'slug'               => 'physics-wave-interference',
                'description'        => "Superposez deux ondes sinusoïdales de fréquence f, de longueur d'onde λ et de déphasage φ réglables. Visualisez les interférences constructives, destructives et les battements.",
                'difficulty_level'   => 'intermediate',
                'simulation_type'    => 'wave_interference',
                'default_parameters' => [
                    'freq_hz'    => 1.5,
                    'wavelength' => 2.4,
                    'amp1'       => 1.0,
                    'amp2'       => 1.0,
                    'phase_deg'  => 0,
                ],
                'instructions'       => [
                    'objectives' => [
                        'Observer le principe de superposition y(x, t) = y₁(x, t) + y₂(x, t).',
                        'Identifier les interférences constructives (φ = 0° : amplitude doublée) et destructives (φ = 180° : annulation).',
                        'Relier la célérité c à la fréquence f et à la longueur d’onde λ (c = λ·f).',
                    ],
                    'steps'      => [
                        'Fixez A₁ = A₂ = 1,0 et faites varier le déphasage φ de 0° à 360° par pas de 45°.',
                        "Enregistrez l'amplitude résultante A_res en fonction de φ.",
                        'Vérifiez la formule A_res = 2A·|cos(φ/2)|.',
                    ],
                    'formula'    => 'c = λ · f   ;   A_res = √(A₁² + A₂² + 2A₁A₂cos φ)',
                ],
                'is_active'          => true,
            ],
            [
                'subject'            => 'physics',
                'title'              => 'Effet Doppler',
                'slug'               => 'physics-doppler-effect',
                'description'        => "Observez les fronts d'onde circulaires émis par une source sonore en mouvement par rapport à un observateur fixe. Comparez la fréquence perçue à l'approche et à l'éloignement jusqu'au mur du son.",
                'difficulty_level'   => 'intermediate',
                'simulation_type'    => 'doppler_effect',
                'default_parameters' => [
                    'source_speed' => 80,
                    'wave_speed'   => 340,
                    'freq_emit'    => 440,
                ],
                'instructions'       => [
                    'objectives' => [
                        "Visualiser la compression des longueurs d'onde à l'avant et leur dilatation à l'arrière.",
                        'Calculer le décalage Doppler f_reçue = f_émise · c / (c ∓ v_s).',
                        'Observer la formation du cône de Mach lorsque v_s ≥ c.',
                    ],
                    'steps'      => [
                        'Réglez f₀ = 440 Hz et augmentez v_source de 0 à 250 m/s.',
                        'Enregistrez la fréquence perçue à l’approche f_app et à l’éloignement f_elo.',
                        'Dépassez 340 m/s (Mach > 1) et décrivez la géométrie du front d’onde.',
                    ],
                    'formula'    => 'f_r = f_e · c / (c ∓ v_s)',
                ],
                'is_active'          => true,
            ],
            [
                'subject'            => 'physics',
                'title'              => 'Lois de Newton & Plan incliné',
                'slug'               => 'physics-inclined-plane',
                'description'        => "Faites glisser un bloc de masse m sur un plan incliné d'angle α avec frottement sec μ. Visualisez le bilan complet des forces (P⃗, R⃗_N, f⃗) et mesurez l'accélération résultante.",
                'difficulty_level'   => 'intermediate',
                'simulation_type'    => 'inclined_plane',
                'default_parameters' => [
                    'angle_deg' => 28,
                    'mass_kg'   => 4.0,
                    'mu'        => 0.20,
                    'gravity'   => 9.81,
                ],
                'instructions'       => [
                    'objectives' => [
                        'Projeter le poids P⃗ en composante tangentielle mg·sin(α) et normale mg·cos(α).',
                        'Déterminer l’angle critique d’adhérence α_c vérifiant tan(α_c) = μ.',
                        'Appliquer la 2e loi de Newton : a = g·(sin α - μ·cos α).',
                    ],
                    'steps'      => [
                        'Fixez μ = 0,30 et augmentez progressivement l’angle α jusqu’au décrochage du bloc.',
                        'Vérifiez que l’angle de glissement vaut arctan(0,30) ≈ 16,7°.',
                        'Enregistrez l’accélération a pour α = 20°, 30°, 45° et 60°.',
                    ],
                    'formula'    => 'a = g · (sin α - μ · cos α)   ;   tan(α_c) = μ',
                ],
                'is_active'          => true,
            ],
            [
                'subject'            => 'physics',
                'title'              => 'Gravitation universelle & Orbites de Kepler',
                'slug'               => 'physics-kepler-orbits',
                'description'        => "Lancez un satellite autour d'un astre central et explorez les lois de Kepler. Modifiez la masse centrale et la vitesse initiale pour obtenir une orbite circulaire, elliptique ou une trajectoire d'évasion.",
                'difficulty_level'   => 'advanced',
                'simulation_type'    => 'kepler_orbits',
                'default_parameters' => [
                    'central_mass' => 1.0,
                    'init_speed'   => 1.05,
                    'init_radius'  => 1.0,
                ],
                'instructions'       => [
                    'objectives' => [
                        'Vérifier la 1re loi de Kepler : trajectoire elliptique dont l’astre occupe un foyer.',
                        'Constater la 2e loi (loi des aires) : la vitesse augmente au périastre et diminue à l’apoastre.',
                        'Identifier la vitesse circulaire v_c et la vitesse de libération v_lib = √2 · v_c.',
                    ],
                    'steps'      => [
                        'Réglez la vitesse initiale à v = 1,00 pour obtenir une orbite circulaire.',
                        'Augmentez v à 1,20 puis 1,45 et observez l’excentricité et l’évasion.',
                        'Enregistrez les vitesses au périastre et à l’apoastre et comparez l’énergie totale.',
                    ],
                    'formula'    => 'F = G·M·m / r²   ;   T² / a³ = 4π² / (G·M)',
                ],
                'is_active'          => true,
            ],

            /* =====================================================================
             * C. CHIMIE (10 expériences)
             * ===================================================================== */
            [
                'subject'            => 'chemistry',
                'title'              => 'Titrage acido-basique pH-métrique',
                'slug'               => 'chemistry-acid-base-titration',
                'description'        => "Réalisez le dosage pH-métrique d'un acide fort ou faible par la soude (NaOH). Contrôlez la burette goutte-à-goutte, observez le virage de l'indicateur coloré et déterminez le volume équivalent V_E.",
                'difficulty_level'   => 'intermediate',
                'simulation_type'    => 'acid_base_titration',
                'default_parameters' => [
                    'acid_type'       => 'strong',
                    'acid_pka'        => 4.75,
                    'acid_conc_mol_l' => 0.10,
                    'acid_vol_ml'     => 20.0,
                    'base_conc_mol_l' => 0.10,
                ],
                'instructions'       => [
                    'objectives' => [
                        'Tracer la courbe pH = f(V_B) et repérer le saut de pH à l’équivalence.',
                        'Choisir un indicateur coloré adapté à la zone de virage du dosage.',
                        'Déterminer la concentration inconnue C_A via C_A·V_A = C_B·V_E.',
                    ],
                    'steps'      => [
                        'Versez la base par pas de 2 mL puis 0,5 mL autour de V_E = 20 mL.',
                        'Enregistrez au moins 8 couples (V_B, pH) et notez la couleur du bécher.',
                        'Comparez la courbe d’un acide fort (pH_E = 7) et d’un acide faible (pH_E > 7).',
                    ],
                    'formula'    => 'C_A · V_A = C_B · V_E',
                ],
                'is_active'          => true,
            ],
            [
                'subject'            => 'chemistry',
                'title'              => 'Loi des gaz parfaits (PV = nRT)',
                'slug'               => 'chemistry-ideal-gas-law',
                'description'        => "Manipulez une enceinte munie d'un piston mobile, d'un brûleur/refroidisseur et d'un manomètre. Observez les chocs moléculaires élastiques et vérifiez les lois de Boyle-Mariotte, Gay-Lussac et Avogadro.",
                'difficulty_level'   => 'beginner',
                'simulation_type'    => 'ideal_gas_law',
                'default_parameters' => [
                    'moles_n'       => 1.0,
                    'temperature_k' => 300,
                    'volume_l'      => 24.6,
                ],
                'instructions'       => [
                    'objectives' => [
                        'Vérifier que P × V est constant à température T et quantité de matière n fixées.',
                        'Relier l’agitation thermique des molécules à la température absolue T (en Kelvin).',
                        'Retrouver la constante universelle des gaz parfaits R = 0,08206 L·atm·mol⁻¹·K⁻¹.',
                    ],
                    'steps'      => [
                        'Fixez n = 1,0 mol et T = 300 K, puis comprimez le piston de 40 L à 10 L.',
                        'Enregistrez (V, P) et vérifiez que la pression quadruple lorsque le volume est divisé par 4.',
                        'Chauffez ensuite le gaz à volume constant jusqu’à 550 K et notez l’évolution de P.',
                    ],
                    'formula'    => 'P · V = n · R · T',
                ],
                'is_active'          => true,
            ],
            [
                'subject'            => 'chemistry',
                'title'              => 'Tableau périodique interactif & Configuration électronique',
                'slug'               => 'chemistry-periodic-table',
                'description'        => "Explorez les 36 premiers éléments chimiques (H à Kr). Visualisez le modèle de Bohr animé avec les couches électroniques K, L, M, N, la structure en sous-couches, le rayon atomique et l'électronégativité.",
                'difficulty_level'   => 'beginner',
                'simulation_type'    => 'periodic_table',
                'default_parameters' => [
                    'atomic_number' => 6,
                ],
                'instructions'       => [
                    'objectives' => [
                        'Déterminer la répartition des électrons sur les couches K, L, M, N pour un numéro atomique Z.',
                        'Identifier les électrons de valence et prévoir l’ion monoatomique stable (règle du duet et de l’octet).',
                        'Comparer l’évolution du rayon atomique et de l’électronégativité le long d’une période et d’une colonne.',
                    ],
                    'steps'      => [
                        'Cliquez sur Li (Z=3), C (Z=6), O (Z=8), F (Z=9), Ne (Z=10) et Na (Z=11).',
                        'Enregistrez Z, la couche externe, l’électronégativité χ et le rayon atomique.',
                        'Expliquez pourquoi les gaz nobles (He, Ne, Ar) sont chimiquement inertes.',
                    ],
                    'formula'    => 'Couche n : 2n² électrons max (K:2, L:8, M:18)',
                ],
                'is_active'          => true,
            ],
            [
                'subject'            => 'chemistry',
                'title'              => 'Cinétique chimique & Facteurs cinétiques',
                'slug'               => 'chemistry-reaction-kinetics',
                'description'        => "Suivez la disparition d'un réactif [A](t) et l'apparition du produit [B](t) au cours du temps. Testez l'influence de la température (loi d'Arrhenius), de la concentration initiale et d'un catalyseur sur t₁/₂.",
                'difficulty_level'   => 'advanced',
                'simulation_type'    => 'reaction_kinetics',
                'default_parameters' => [
                    'initial_conc_mol_l' => 0.60,
                    'temperature_c'      => 25,
                    'catalyst_enabled'   => false,
                    'reaction_order'     => 1,
                ],
                'instructions'       => [
                    'objectives' => [
                        'Mesurer le temps de demi-réaction t₁/₂ où [A](t₁/₂) = [A]₀ / 2.',
                        "Mettre en évidence l'accélération de la réaction lorsque la température augmente.",
                        "Quantifier l'abaissement de l'énergie d'activation Ea en présence d'un catalyseur.",
                    ],
                    'steps'      => [
                        'Lancez la réaction à 25 °C sans catalyseur et relevez t₁/₂ et la vitesse initiale v₀.',
                        'Augmentez la température à 55 °C puis activez le catalyseur.',
                        'Enregistrez chaque jeu de mesures et comparez les temps de demi-réaction.',
                    ],
                    'formula'    => 'k = A·e^(-Ea / RT)   ;   Ordre 1 : t₁/₂ = ln(2) / k',
                ],
                'is_active'          => true,
            ],
            [
                'subject'            => 'chemistry',
                'title'              => 'Équilibre chimique & Principe de Le Chatelier',
                'slug'               => 'chemistry-chemical-equilibrium',
                'description'        => "Perturbez un équilibre gazeux réversible (ex. N₂ + 3H₂ ⇌ 2NH₃, ΔH < 0) en modifiant la température, la pression ou une concentration. Observez la comparaison Q_r vs K et le déplacement de l'équilibre.",
                'difficulty_level'   => 'advanced',
                'simulation_type'    => 'chemical_equilibrium',
                'default_parameters' => [
                    'temp_c'      => 400,
                    'pressure_atm' => 20,
                    'n2_conc'     => 1.0,
                    'h2_conc'     => 3.0,
                ],
                'instructions'       => [
                    'objectives' => [
                        'Prévoir le sens d’évolution spontanée en comparant le quotient de réaction Q_r à la constante K.',
                        'Appliquer le principe de Le Chatelier face à une hausse de pression ou de température.',
                        'Identifier les conditions industrielles qui optimisent le rendement en ammoniac NH₃.',
                    ],
                    'steps'      => [
                        'Augmentez la pression de 10 atm à 60 atm et observez le rendement en NH₃.',
                        'Augmentez la température de 300 °C à 550 °C (réaction exothermique) et notez la baisse de K.',
                        'Enregistrez (T, P, K, taux de conversion) pour 5 états d’équilibre.',
                    ],
                    'formula'    => 'Q_r = [NH₃]² / ([N₂]·[H₂]³)  ;  À l’équilibre : Q_r = K(T)',
                ],
                'is_active'          => true,
            ],
            [
                'subject'            => 'chemistry',
                'title'              => 'Pile électrochimique (Daniell) & Oxydoréduction',
                'slug'               => 'chemistry-daniell-cell',
                'description'        => "Assemblez une pile Daniell Zn(s)|Zn²⁺(aq) || Cu²⁺(aq)|Cu(s) avec pont salin. Visualisez la migration des électrons et des ions, l'évolution des masses des électrodes et la f.é.m. E selon la loi de Nernst.",
                'difficulty_level'   => 'intermediate',
                'simulation_type'    => 'daniell_cell',
                'default_parameters' => [
                    'zn_conc'  => 1.0,
                    'cu_conc'  => 1.0,
                    'load_ohm' => 50,
                ],
                'instructions'       => [
                    'objectives' => [
                        'Identifier l’anode (oxydation du zinc Zn → Zn²⁺ + 2e⁻) et la cathode (réduction Cu²⁺ + 2e⁻ → Cu).',
                        'Distinguer le sens de circulation des électrons dans le circuit externe et des ions dans le pont salin.',
                        'Calculer la force électromotrice E = E° - (0,059/2)·log([Zn²⁺]/[Cu²⁺]).',
                    ],
                    'steps'      => [
                        'Dans les conditions standard ([Zn²⁺] = [Cu²⁺] = 1 mol/L), vérifiez E° = 1,10 V.',
                        'Faites varier [Cu²⁺] de 0,01 à 2,0 mol/L et relevez la variation de la f.é.m. E.',
                        'Observez la perte de masse de l’électrode de zinc et le dépôt de cuivre au cours du débit.',
                    ],
                    'formula'    => 'E = 1,10 - 0,0295 · log([Zn²⁺] / [Cu²⁺])  (à 25 °C)',
                ],
                'is_active'          => true,
            ],
            [
                'subject'            => 'chemistry',
                'title'              => 'Dissolution, Dilution & Concentration molaire',
                'slug'               => 'chemistry-dilution-molarity',
                'description'        => "Préparez une solution mère par pesée de soluté (CuSO₄ ou KMnO₄), puis réalisez une dilution en fiole jaugée. Observez la variation d'intensité colorée et vérifiez la conservation de la matière.",
                'difficulty_level'   => 'beginner',
                'simulation_type'    => 'dilution_molarity',
                'default_parameters' => [
                    'solute'     => 'CuSO4',
                    'mass_g'     => 4.0,
                    'vol_init_ml' => 100,
                    'vol_add_ml' => 100,
                ],
                'instructions'       => [
                    'objectives' => [
                        'Calculer la quantité de matière n = m / M et la concentration molaire C = n / V.',
                        'Vérifier la loi de dilution C₁·V₁ = C₂·V₂ et calculer le facteur de dilution F = V₂ / V₁.',
                        'Relier la dilution à la diminution visuelle de la teinte de la solution.',
                    ],
                    'steps'      => [
                        'Dissolvez m = 4,0 g de CuSO₄ (M = 159,6 g/mol) dans 100 mL d’eau et notez C₁.',
                        'Ajoutez progressivement de l’eau distillée pour atteindre 200 mL, 300 mL et 500 mL.',
                        'Enregistrez (V_total, C, facteur F) et vérifiez que n reste constant.',
                    ],
                    'formula'    => 'n = m / M  ;  C₁ · V₁ = C₂ · V₂',
                ],
                'is_active'          => true,
            ],
            [
                'subject'            => 'chemistry',
                'title'              => 'Spectrophotométrie & Loi de Beer-Lambert',
                'slug'               => 'chemistry-beer-lambert',
                'description'        => "Traversez une cuve de solution colorée par un faisceau monochromatique de longueur d'onde λ réglable. Mesurez la transmittance T et l'absorbance A = ε·ℓ·C pour tracer une droite d'étalonnage.",
                'difficulty_level'   => 'intermediate',
                'simulation_type'    => 'beer_lambert',
                'default_parameters' => [
                    'wavelength_nm' => 530,
                    'conc_mmol_l'   => 0.40,
                    'path_cm'       => 1.0,
                    'species'       => 'KMnO4',
                ],
                'instructions'       => [
                    'objectives' => [
                        'Choisir la longueur d’onde de travail λ_max correspondant au maximum d’absorption.',
                        'Vérifier la proportionnalité A = ε · ℓ · C (loi de Beer-Lambert).',
                        'Exploiter la droite d’étalonnage pour déterminer une concentration inconnue.',
                    ],
                    'steps'      => [
                        'Balayez λ de 400 nm à 700 nm pour trouver le maximum d’absorption du permanganate (≈ 525 nm).',
                        'À λ_max fixe, faites varier C de 0,10 à 1,00 mmol/L et enregistrez (C, A).',
                        'Vérifiez la linéarité de la courbe A = f(C) et calculez ε.',
                    ],
                    'formula'    => 'A = -log₁₀(I / I₀) = ε · ℓ · C',
                ],
                'is_active'          => true,
            ],
            [
                'subject'            => 'chemistry',
                'title'              => "Équilibrage d'équations chimiques & Stœchiométrie",
                'slug'               => 'chemistry-stoichiometry',
                'description'        => "Ajustez les quantités initiales de réactifs et explorez le tableau d'avancement dynamique jusqu'à l'avancement maximal x_max. Identifiez automatiquement le réactif limitant et les espèces restantes.",
                'difficulty_level'   => 'beginner',
                'simulation_type'    => 'stoichiometry',
                'default_parameters' => [
                    'reaction' => 'water',
                    'n_r1'     => 4.0,
                    'n_r2'     => 3.0,
                ],
                'instructions'       => [
                    'objectives' => [
                        'Vérifier la conservation des éléments et de la masse (Lavoisier).',
                        'Déterminer le réactif limitant en comparant n₁/a et n₂/b.',
                        'Construire le tableau d’avancement (état initial, en cours, état final à x_max).',
                    ],
                    'steps'      => [
                        'Sélectionnez la synthèse de l’eau (2 H₂ + O₂ → 2 H₂O) avec 4 mol de H₂ et 3 mol de O₂.',
                        'Déplacez le curseur d’avancement x de 0 jusqu’à x_max et identifiez le réactif limitant.',
                        'Ajustez les quantités pour atteindre exactement les proportions stœchiométriques.',
                    ],
                    'formula'    => 'x_max = min( n₁ / ν₁ , n₂ / ν₂ )',
                ],
                'is_active'          => true,
            ],
            [
                'subject'            => 'chemistry',
                'title'              => "Changements d'état & Courbe de chauffage de l'eau",
                'slug'               => 'chemistry-phase-changes',
                'description'        => "Chauffez un échantillon de glace de -30 °C à 140 °C à puissance constante. Visualisez l'agitation moléculaire (solide cristallin, liquide, gaz) et les deux paliers isothermes de fusion (0 °C) et vaporisation (100 °C).",
                'difficulty_level'   => 'beginner',
                'simulation_type'    => 'phase_changes',
                'default_parameters' => [
                    'mass_g'  => 100,
                    'power_w' => 400,
                ],
                'instructions'       => [
                    'objectives' => [
                        'Identifier les cinq zones de la courbe de chauffage T = f(t) d’un corps pur.',
                        'Expliquer pourquoi la température reste constante lors d’un changement d’état (chaleur latente L).',
                        'Comparer l’énergie de fusion (334 J/g) et l’énergie de vaporisation (2260 J/g).',
                    ],
                    'steps'      => [
                        'Lancez le chauffage de 100 g de glace à 400 W et relevez la température toutes les 20 s.',
                        'Mesurez la durée du palier à 0 °C et celle du palier à 100 °C.',
                        'Déduisez pourquoi le palier de vaporisation est presque 7 fois plus long que celui de fusion.',
                    ],
                    'formula'    => 'Q = m · c · ΔT   (phase)   ;   Q = m · L   (palier)',
                ],
                'is_active'          => true,
            ],

            /* =====================================================================
             * D. BIOLOGIE & GÉOLOGIE / SVT (15 expériences)
             * ===================================================================== */
            [
                'subject'            => 'svt',
                'title'              => 'Mitose & Méiose cellulaire',
                'slug'               => 'svt-mitosis-meiosis',
                'description'        => "Observez étape par étape la dynamique des chromosomes, du fuseau mitotique et de l'enveloppe nucléaire de la prophase à la télophase. Comparez division conforme (mitose) et division réductionnelle/équationnelle (méiose).",
                'difficulty_level'   => 'intermediate',
                'simulation_type'    => 'mitosis_meiosis',
                'default_parameters' => [
                    'mode'     => 'mitosis',
                    'n_pairs'  => 2,
                    'progress' => 0,
                ],
                'instructions'       => [
                    'objectives' => [
                        'Reconnaître les phases clés : prophase, métaphase, anaphase et télophase.',
                        'Suivre l’évolution de la quantité d’ADN (Q → 2Q → Q en mitose ; 2Q → Q → Q/2 en méiose).',
                        'Comprendre le brassage génétique et le passage de 2n à n chromosomes en méiose.',
                    ],
                    'steps'      => [
                        'Parcourez la mitose phase par phase et notez le nombre de chromatides par chromosome.',
                        'Basculez en mode Méiose et observez la séparation des homologues (Anaphase I) puis des chromatides (Anaphase II).',
                        'Enregistrez l’état chromosomique (ploïdie, quantité d’ADN) à chaque phase.',
                    ],
                    'formula'    => 'Mitose : 2n → 2 × (2n)   ;   Méiose : 2n → 4 × (n)',
                ],
                'is_active'          => true,
            ],
            [
                'subject'            => 'svt',
                'title'              => 'Synthèse des protéines (Transcription & Traduction)',
                'slug'               => 'svt-protein-synthesis',
                'description'        => "Suivez l'expression d'un gène du noyau vers le cytoplasme : transcription d'un brin d'ADN en ARNm par l'ARN polymérase, puis décodage codon par codon au niveau du ribosome pour assembler une chaîne polypeptidique.",
                'difficulty_level'   => 'intermediate',
                'simulation_type'    => 'protein_synthesis',
                'default_parameters' => [
                    'sequence_preset' => 'normal',
                    'mutation_pos'    => -1,
                ],
                'instructions'       => [
                    'objectives' => [
                        'Appliquer la complémentarité des bases ADN → ARNm (A→U, T→A, C→G, G→C).',
                        'Utiliser le code génétique pour traduire chaque codon (triplet) en acide aminé.',
                        'Étudier l’impact d’une mutation ponctuelle (silencieuse, faux-sens ou non-sens).',
                    ],
                    'steps'      => [
                        'Observez la transcription complète de la séquence normale puis sa traduction à partir du codon AUG.',
                        'Introduisez une mutation ponctuelle et observez la protéine synthétisée.',
                        'Enregistrez les séquences ADN, ARNm et acides aminés avant et après mutation.',
                    ],
                    'formula'    => 'ADN (noyau) —[Transcription]→ ARNm —[Traduction]→ Protéine',
                ],
                'is_active'          => true,
            ],
            [
                'subject'            => 'svt',
                'title'              => 'Photosynthèse & Facteurs limitants',
                'slug'               => 'svt-photosynthesis',
                'description'        => "Placez une plante aquatique (élodée) sous un éclairage réglable et mesurez le dégagement de bulles de dioxygène (O₂) en fonction de l'intensité lumineuse, de la teneur en CO₂ et de la température.",
                'difficulty_level'   => 'beginner',
                'simulation_type'    => 'photosynthesis',
                'default_parameters' => [
                    'light_pct' => 60,
                    'co2_ppm'   => 400,
                    'temp_c'    => 24,
                ],
                'instructions'       => [
                    'objectives' => [
                        'Mettre en évidence la production de dioxygène O₂ sous éclairement.',
                        'Identifier le plateau de saturation traduisant un facteur limitant (lumière ou CO₂).',
                        'Repérer l’optimum thermique de l’activité photosynthétique (≈ 25-30 °C).',
                    ],
                    'steps'      => [
                        'Fixez CO₂ = 400 ppm et T = 24 °C, puis augmentez la lumière de 0 % à 100 %.',
                        'Enregistrez le débit de bulles d’O₂/min et observez l’apparition du plateau.',
                        'Augmentez le CO₂ à 1000 ppm et vérifiez que le plateau remonte.',
                    ],
                    'formula'    => '6 CO₂ + 6 H₂O —[Lumière]→ C₆H₁₂O₆ + 6 O₂',
                ],
                'is_active'          => true,
            ],
            [
                'subject'            => 'svt',
                'title'              => 'Respiration cellulaire & Échanges gazeux alvéolaires',
                'slug'               => 'svt-cellular-respiration',
                'description'        => "Visualisez la diffusion passive de l'O₂ et du CO₂ à travers la membrane alvéolo-capillaire selon les gradients de pression partielle, puis leur utilisation par les mitochondries en fonction de l'effort physique.",
                'difficulty_level'   => 'beginner',
                'simulation_type'    => 'cellular_respiration',
                'default_parameters' => [
                    'effort_pct'   => 30,
                    'altitude_m'   => 0,
                    'resp_rate'    => 14,
                ],
                'instructions'       => [
                    'objectives' => [
                        'Relier la diffusion gazeuse à la différence de pression partielle ΔP entre alvéole et capillaire.',
                        'Comparer la consommation d’O₂ et la production d’ATP au repos et à l’effort intense.',
                        'Observer l’effet de l’altitude sur la saturation sanguine en O₂.',
                    ],
                    'steps'      => [
                        'Relevez les pressions partielles P(O₂) et P(CO₂) au repos (effort = 15 %, altitude = 0 m).',
                        'Augmentez l’effort à 80 % puis testez une altitude de 3500 m.',
                        'Enregistrez la saturation en O₂ et le flux d’ATP produit pour chaque situation.',
                    ],
                    'formula'    => 'C₆H₁₂O₆ + 6 O₂ → 6 CO₂ + 6 H₂O + ≈ 36 ATP',
                ],
                'is_active'          => true,
            ],
            [
                'subject'            => 'svt',
                'title'              => 'Activité enzymatique',
                'slug'               => 'svt-enzyme-kinetics',
                'description'        => "Visualisez la formation du complexe enzyme-substrat (ES) à l'échelle moléculaire et mesurez la vitesse de catalyse en fonction de la température, du pH et de la concentration en substrat [S].",
                'difficulty_level'   => 'intermediate',
                'simulation_type'    => 'enzyme_kinetics',
                'default_parameters' => [
                    'temp_c'      => 37,
                    'ph'          => 7.0,
                    'substrate_m' => 50,
                    'enzyme_type' => 'amylase',
                ],
                'instructions'       => [
                    'objectives' => [
                        'Identifier la température optimale et le pH optimal d’une enzyme (amylase salivaire ou pepsine).',
                        'Comprendre la dénaturation irréversible de la structure 3D à haute température.',
                        'Observer la saturation des sites actifs (V_max) lorsque [S] augmente.',
                    ],
                    'steps'      => [
                        'Pour l’amylase (pH optimal 7), balayez la température de 5 °C à 70 °C et enregistrez la vitesse v.',
                        'Passez à la pepsine gastrique et déterminez son pH optimal.',
                        'Faites varier la concentration en substrat [S] et repérez V_max.',
                    ],
                    'formula'    => 'E + S ⇌ ES → E + P   ;   v = V_max · [S] / (K_m + [S])',
                ],
                'is_active'          => true,
            ],
            [
                'subject'            => 'svt',
                'title'              => 'Transmission génétique & Lois de Mendel',
                'slug'               => 'svt-mendelian-genetics',
                'description'        => "Réalisez des croisements mono- et dihybrides (pois de Mendel : couleur et forme). Générez automatiquement l'échiquier de Punnett, les proportions génotypiques/phénotypiques et simulez un échantillon de descendants.",
                'difficulty_level'   => 'beginner',
                'simulation_type'    => 'mendelian_genetics',
                'default_parameters' => [
                    'mode'    => 'monohybrid',
                    'p1_g1'   => 'Aa',
                    'p2_g1'   => 'Aa',
                    'p1_g2'   => 'Bb',
                    'p2_g2'   => 'Bb',
                ],
                'instructions'       => [
                    'objectives' => [
                        'Vérifier la 1re loi de Mendel (uniformité des hybrides F₁ lors du croisement AA × aa).',
                        'Retrouver les proportions phénotypiques 3/4 – 1/4 en F₂ (monohybridisme) et 9:3:3:1 (dihybridisme).',
                        'Interpréter un croisement-test (test-cross) avec un individu homozygote récessif.',
                    ],
                    'steps'      => [
                        'Croisez AA × aa puis Aa × Aa et enregistrez les pourcentages phénotypiques.',
                        'Effectuez un test-cross Aa × aa et observez le rapport 50 % / 50 %.',
                        'Basculez en dihybridisme (AaBb × AaBb) et vérifiez la répartition 9/16, 3/16, 3/16, 1/16.',
                    ],
                    'formula'    => 'F₂ monohybride : 3/4 [A] : 1/4 [a]   ;   dihybride : 9 : 3 : 3 : 1',
                ],
                'is_active'          => true,
            ],
            [
                'subject'            => 'svt',
                'title'              => "Potentiel d'action & Transmission synaptique",
                'slug'               => 'svt-action-potential',
                'description'        => "Stimulez un axone avec une intensité réglable pour franchir le seuil de dépolarisation (-55 mV). Observez l'ouverture séquentielle des canaux Na⁺/K⁺ voltage-dépendants et la libération de neurotransmetteurs dans la synapse.",
                'difficulty_level'   => 'advanced',
                'simulation_type'    => 'action_potential',
                'default_parameters' => [
                    'stimulus_mv' => 25,
                    'myelin'      => true,
                ],
                'instructions'       => [
                    'objectives' => [
                        'Vérifier la loi du « tout ou rien » au franchissement du seuil de -55 mV.',
                        'Relier la dépolarisation (+35 mV) à l’entrée de Na⁺ et la repolarisation à la sortie de K⁺.',
                        'Observer le codage en fréquence des potentiels d’action et l’exocytose synaptique.',
                    ],
                    'steps'      => [
                        'Testez une stimulation faible (10 mV < seuil) puis dépassez 15 mV.',
                        'Enregistrez le potentiel de repos (-70 mV), le pic (+35 mV) et l’hyperpolarisation (-80 mV).',
                        'Comparez la vitesse de conduction avec et sans gaine de myéline.',
                    ],
                    'formula'    => 'Repos ≈ -70 mV  |  Seuil ≈ -55 mV  |  Pic ≈ +35 mV',
                ],
                'is_active'          => true,
            ],
            [
                'subject'            => 'svt',
                'title'              => 'Réponse immunitaire',
                'slug'               => 'svt-immune-response',
                'description'        => "Simulez la pénétration d'un antigène dans l'organisme. Observez la réaction immunitaire innée (phagocytose par les macrophages) suivie de la réponse adaptative (lymphocytes T, lymphocytes B et production d'anticorps).",
                'difficulty_level'   => 'intermediate',
                'simulation_type'    => 'immune_response',
                'default_parameters' => [
                    'antigen_load' => 45,
                    'vaccinated'   => false,
                ],
                'instructions'       => [
                    'objectives' => [
                        'Distinguer la réponse innée (rapide, non spécifique) de la réponse adaptative (spécifique, mémoire).',
                        'Suivre la cinétique des antigènes, lymphocytes B/T et anticorps au fil des jours.',
                        'Mettre en évidence la mémoire immunitaire lors d’une vaccination (réponse secondaire rapide et amplifiée).',
                    ],
                    'steps'      => [
                        'Lancez une infection primaire (non vacciné) et notez le délai d’apparition des anticorps.',
                        'Activez le statut « Vacciné (cellules mémoire) » et répétez l’infection.',
                        'Enregistrez le pic d’anticorps et la durée d’élimination de l’antigène dans les deux cas.',
                    ],
                    'formula'    => 'Antigène + Anticorps → Complexe immun → Phagocytose',
                ],
                'is_active'          => true,
            ],
            [
                'subject'            => 'svt',
                'title'              => 'Cycle cardiaque & Circulation sanguine',
                'slug'               => 'svt-cardiac-cycle',
                'description'        => "Visualisez les contractions des oreillettes et des ventricules (systole/diastole), l'ouverture des valves cardiaques, la double circulation pulmonaire/systémique et le tracé ECG (onde P, complexe QRS, onde T) en direct.",
                'difficulty_level'   => 'intermediate',
                'simulation_type'    => 'cardiac_cycle',
                'default_parameters' => [
                    'bpm'       => 72,
                    'stroke_ml' => 70,
                ],
                'instructions'       => [
                    'objectives' => [
                        'Relier chaque onde de l’ECG (P, QRS, T) à l’événement mécanique correspondant.',
                        'Calculer le débit cardiaque Qc = FC × VES (en L/min).',
                        'Observer la raccourcissement de la diastole lorsque la fréquence cardiaque augmente à l’effort.',
                    ],
                    'steps'      => [
                        'Au repos (72 bpm, VES = 70 mL), mesurez la durée d’un cycle et le débit cardiaque.',
                        'Augmentez la fréquence à 140 bpm et le VES à 110 mL (effort intense).',
                        'Enregistrez (FC, VES, Qc, durée systole/diastole) pour 4 niveaux d’activité.',
                    ],
                    'formula'    => 'Q_c = F_C × V_ES   (en L/min)',
                ],
                'is_active'          => true,
            ],
            [
                'subject'            => 'svt',
                'title'              => 'Régulation de la glycémie',
                'slug'               => 'svt-glycemia-regulation',
                'description'        => "Simulez la prise d'un repas riche en glucides ou une période de jeûne/effort. Observez la réponse hormonale du pancréas (insuline vs glucagon), le stockage/déstockage du glycogène hépatique et le retour vers 1,0 g/L.",
                'difficulty_level'   => 'intermediate',
                'simulation_type'    => 'glycemia_regulation',
                'default_parameters' => [
                    'meal_carbs_g' => 75,
                    'exercise_pct' => 10,
                    'profile'      => 'normal',
                ],
                'instructions'       => [
                    'objectives' => [
                        'Expliquer le rôle hypoglycémiant de l’insuline (glycogénogenèse dans le foie et les muscles).',
                        'Expliquer le rôle hyperglycémiant du glucagon (glycogénolyse lors du jeûne ou de l’effort).',
                        'Comparer la régulation normale aux profils diabétique de type 1 et de type 2.',
                    ],
                    'steps'      => [
                        'Simulez un repas de 80 g de glucides chez un sujet sain et mesurez le pic glycémique et le retour à 1 g/L.',
                        'Testez le profil Diabète de type 1 (déficit en insuline) et observez l’hyperglycémie persistante.',
                        'Enregistrez la glycémie, l’insulinémie et les réserves hépatiques à t = 0, 1 h, 2 h et 4 h.',
                    ],
                    'formula'    => 'Glycémie normale à jeun : 0,70 à 1,10 g/L',
                ],
                'is_active'          => true,
            ],
            [
                'subject'            => 'svt',
                'title'              => 'Tectonique des plaques',
                'slug'               => 'svt-plate-tectonics',
                'description'        => "Explorez en coupe lithosphérique les trois types de frontières de plaques : divergence (dorsale océanique), convergence (subduction avec fosse, plan de Wadati-Benioff et arc volcanique) et faille transformante.",
                'difficulty_level'   => 'beginner',
                'simulation_type'    => 'plate_tectonics',
                'default_parameters' => [
                    'boundary_type' => 'subduction',
                    'speed_cm_yr'   => 6.0,
                ],
                'instructions'       => [
                    'objectives' => [
                        'Associer chaque contexte géodynamique à ses reliefs, séismes et magmatisme caractéristiques.',
                        'Observer l’enfoncement de la lithosphère océanique dense dans l’asthénosphère en subduction.',
                        'Estimer le déplacement d’une plaque sur plusieurs millions d’années (d = v × t).',
                    ],
                    'steps'      => [
                        'Observez successivement la dorsale océanique, la zone de subduction et la faille transformante.',
                        'Faites varier la vitesse des plaques (2 à 12 cm/an) et notez la fréquence sismique.',
                        'Enregistrez pour chaque contexte le type de contrainte et la profondeur des foyers sismiques.',
                    ],
                    'formula'    => 'Déplacement : d (km) = v (cm/an) × Δt (Ma) × 10',
                ],
                'is_active'          => true,
            ],
            [
                'subject'            => 'svt',
                'title'              => "Ondes sismiques (P, S, L) & Localisation d'épicentre",
                'slug'               => 'svt-seismic-waves',
                'description'        => "Déclenchez un séisme et observez la propagation des ondes P (primaires), S (secondaires) et L (surface) vers trois stations sismographiques. Utilisez le décalage Δt(S - P) pour localiser l'épicentre par triangulation.",
                'difficulty_level'   => 'intermediate',
                'simulation_type'    => 'seismic_waves',
                'default_parameters' => [
                    'epicenter_x' => 62,
                    'epicenter_y' => 42,
                    'magnitude'   => 5.8,
                ],
                'instructions'       => [
                    'objectives' => [
                        'Comparer les vitesses des ondes P (≈ 6,0 km/s), S (≈ 3,5 km/s) et L (≈ 2,5 km/s).',
                        'Calculer la distance épicentrale d à partir du délai d’arrivée Δt = t_S - t_P.',
                        'Comprendre le principe de la triangulation par intersection de 3 cercles.',
                    ],
                    'steps'      => [
                        'Déplacez l’épicentre sur la carte et lancez l’enregistrement sismographique.',
                        'Relevez Δt(S - P) sur les stations A, B et C et vérifiez les distances calculées.',
                        'Observez que les trois cercles se croisent exactement sur l’épicentre.',
                    ],
                    'formula'    => 'd = Δt / (1/v_S - 1/v_P) ≈ 8,4 · Δt  (km)',
                ],
                'is_active'          => true,
            ],
            [
                'subject'            => 'svt',
                'title'              => 'Cycle des roches (Magmatique, Sédimentaire, Métamorphique)',
                'slug'               => 'svt-rock-cycle',
                'description'        => "Faites évoluer une roche dans le diagramme Pression-Température (P-T) et sur le cycle géologique interactif. Déclenchez érosion, diagenèse, métamorphisme, fusion partielle et cristallisation lente ou rapide.",
                'difficulty_level'   => 'beginner',
                'simulation_type'    => 'rock_cycle',
                'default_parameters' => [
                    'temp_c'      => 450,
                    'pressure_kb' => 5.0,
                    'cooling_fast' => false,
                ],
                'instructions'       => [
                    'objectives' => [
                        'Situer les domaines sédimentaire, métamorphique et magmatique (anatexie) dans le diagramme P-T.',
                        'Distinguer roche plutonique (granite, refroidissement lent) et roche volcanique (basalte, refroidissement rapide).',
                        'Décrire les transformations cycliques reliant les trois grandes familles de roches.',
                    ],
                    'steps'      => [
                        'Explorez 4 couples (T, P) : surface (20 °C ; 0,1 kbar), enfouissement (150 °C ; 1 kbar), métamorphisme (550 °C ; 6 kbar) et fusion (> 900 °C).',
                        'Comparez la texture grenue et microlithique selon la vitesse de refroidissement.',
                        'Enregistrez le faciès rocheux obtenu pour chaque couple (T, P).',
                    ],
                    'formula'    => 'Gradient géothermique moyen ≈ 30 °C / km',
                ],
                'is_active'          => true,
            ],
            [
                'subject'            => 'svt',
                'title'              => 'Volcanisme effusif vs explosif',
                'slug'               => 'svt-volcanism',
                'description'        => "Modifiez la teneur en silice (SiO₂), la richesse en gaz dissous et la température du magma. Observez la transition entre volcanisme effusif (coulées de lave fluides) et volcanisme explosif (dôme, nuée ardente, panache).",
                'difficulty_level'   => 'beginner',
                'simulation_type'    => 'volcanism',
                'default_parameters' => [
                    'silica_pct' => 52,
                    'gas_pct'    => 2.5,
                    'magma_temp' => 1120,
                ],
                'instructions'       => [
                    'objectives' => [
                        'Relier la teneur en silice SiO₂ et la température à la viscosité du magma.',
                        'Expliquer pourquoi un magma visqueux riche en gaz provoque une éruption explosive.',
                        'Distinguer les édifices volcaniques : cône/bouclier effusif vs stratovolcan explosif.',
                    ],
                    'steps'      => [
                        'Réglez SiO₂ = 48 %, Gaz = 1,5 %, T = 1180 °C et observez l’éruption effusive.',
                        'Augmentez SiO₂ à 70 %, Gaz à 6 % et abaissez T à 850 °C pour déclencher le régime explosif.',
                        'Enregistrez l’indice de viscosité, le type d’éruption et la hauteur du panache.',
                    ],
                    'formula'    => '↑ SiO₂ + ↓ T ⇒ ↑ Viscosité ⇒ Piégeage des gaz ⇒ Explosion',
                ],
                'is_active'          => true,
            ],
            [
                'subject'            => 'svt',
                'title'              => 'Stratigraphie & Datation relative',
                'slug'               => 'svt-stratigraphy',
                'description'        => "Analysez une coupe géologique interactive comportant strates sédimentaires, plissement, faille, intrusion magmatique et fossiles stratigraphiques (trilobites, ammonites, nummulites) pour reconstituer la chronologie relative.",
                'difficulty_level'   => 'intermediate',
                'simulation_type'    => 'stratigraphy',
                'default_parameters' => [
                    'scenario'   => 'fault_intrusion',
                    'show_ages'  => false,
                ],
                'instructions'       => [
                    'objectives' => [
                        'Appliquer les principes de superposition, de continuité, de recoupement et d’inclusion.',
                        'Utiliser un fossile stratigraphique (trilobite = Paléozoïque, ammonite = Mésozoïque, nummulite = Cénozoïque) pour dater une strate.',
                        'Reconstituer l’ordre chronologique complet des événements géologiques d’une coupe.',
                    ],
                    'steps'      => [
                        'Inspectez chaque couche et structure de la coupe (cliquer pour mettre en évidence).',
                        'Déterminez si la faille est antérieure ou postérieure à l’intrusion granitique par le principe de recoupement.',
                        'Enregistrez votre chronologie relative du plus ancien au plus récent dans le compte-rendu.',
                    ],
                    'formula'    => 'Tout événement qui en recoupe un autre lui est postérieur.',
                ],
                'is_active'          => true,
            ],
        ];

        foreach ($experiments as $exp) {
            LabExperiment::firstOrCreate(
                ['slug' => $exp['slug']],
                $exp
            );
        }
    }
}
