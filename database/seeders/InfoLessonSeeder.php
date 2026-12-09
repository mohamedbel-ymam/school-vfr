<?php

namespace Database\Seeders;

use App\Models\InfoExercise;
use App\Models\InfoLesson;
use App\Models\Subject;
use App\Models\User;
use Illuminate\Database\Seeder;

class InfoLessonSeeder extends Seeder
{
    public function run(): void
    {
        // Ensure the Informatique subject exists cleanly
        $infoSubject = Subject::whereRaw('LOWER(name) LIKE ?', ['%informatique%'])
            ->orWhereRaw('LOWER(code) IN (?, ?, ?)', ['info', 'inf', 'nsi'])
            ->first();

        if (!$infoSubject) {
            $infoSubject = Subject::create([
                'name' => 'Informatique',
                'code' => 'INFO',
            ]);
        }

        // Resolve a default owner (an Informatique teacher if present, else any teacher/admin)
        $owner = User::where('subject_id', $infoSubject->id)->where('role', 'teacher')->first()
            ?? User::where('role', 'teacher')->first()
            ?? User::whereIn('role', ['admin', 'superadmin'])->first();

        if (!$owner) {
            $owner = User::factory()->create([
                'firstname'  => 'Professeur',
                'lastname'   => 'Informatique',
                'email'      => 'prof.informatique@takwa.local',
                'role'       => 'teacher',
                'subject_id' => $infoSubject->id,
            ]);
        }

        $starterLessons = [
            /* ==================== 1. PYTHON : BASES & BOUCLES ==================== */
            [
                'slug'        => 'python-bases-et-boucles',
                'language'    => 'python',
                'title'       => 'Python : Variables, Conditions & Boucles (for / while)',
                'order_index' => 1,
                'documentation_md' => <<<'MD'
# Bases de Python & Structures Répétitives

Python est un langage interprété, lisible et particulièrement adapté à l'algorithmique au lycée.

## 1. Variables et Types de base
```python
nom = "Amina"       # str (chaîne de caractères)
age = 16            # int (entier)
moyenne = 17.5      # float (nombre décimal)
est_admis = True    # bool (booléen)
print(f"Bonjour {nom}, moyenne = {moyenne}")
```

## 2. Structures conditionnelles (`if / elif / else`)
```python
if moyenne >= 16:
    print("Mention Très Bien")
elif moyenne >= 12:
    print("Mention Assez Bien")
else:
    print("Poursuis tes efforts")
```

## 3. La boucle `for` avec `range()`
`range(debut, fin, pas)` génère des entiers de `debut` inclus jusqu'à `fin` **exclu** :
```python
somme = 0
for n in range(1, 11):
    somme += n
print("Somme 1..10 =", somme)
```

## 4. La boucle `while`
```python
compteur = 3
while compteur > 0:
    print(compteur)
    compteur -= 1
print("Décollage !")
```
MD,
                'tutorial_steps' => [
                    [
                        'title'        => 'Étape 1 : Afficher un message formaté',
                        'explanation'  => "Utilisez une f-string avec `print()` pour afficher une variable dans une phrase.",
                        'starter_code' => [
                            'python' => "prenom = \"Youssef\"\nniveau = \"1BAC\"\nprint(f\"Bienvenue {prenom} en classe de {niveau} !\")\n",
                        ],
                    ],
                    [
                        'title'        => 'Étape 2 : Tester la parité avec le modulo (%)',
                        'explanation'  => "L'opérateur `%` renvoie le reste de la division euclidienne. Un nombre est pair si `n % 2 == 0`.",
                        'starter_code' => [
                            'python' => "for n in range(1, 7):\n    if n % 2 == 0:\n        print(n, \"est pair\")\n    else:\n        print(n, \"est impair\")\n",
                        ],
                    ],
                    [
                        'title'        => 'Étape 3 : Accumuler une somme dans une boucle',
                        'explanation'  => "Initialisez un accumulateur `total = 0` avant la boucle, puis ajoutez chaque valeur.",
                        'starter_code' => [
                            'python' => "total = 0\nfor i in range(1, 6):\n    total = total + i\nprint(\"Total =\", total)\n",
                        ],
                    ],
                ],
                'exercise' => [
                    'title'           => 'Exercice 1 : Somme des nombres pairs de 1 à 20',
                    'instructions_md' => <<<'MD'
Écrivez un programme Python qui :
1. Parcourt tous les entiers de **1 à 20 inclus** à l'aide d'une boucle `for`.
2. Additionne uniquement les nombres **pairs** (`n % 2 == 0`) dans une variable `somme`.
3. Affiche exactement la valeur finale (qui doit être **110**) avec `print(somme)` (ou `print("Somme =", somme)`).

**Astuce :** N'oubliez pas que `range(1, 21)` s'arrête à `20` inclus !
MD,
                    'starter_code' => [
                        'python' => "# Calculez la somme des entiers pairs de 1 à 20 inclus\nsomme = 0\n\n# Complétez la boucle ci-dessous :\nfor n in range(1, 21):\n    pass\n\nprint(\"Somme =\", somme)\n",
                    ],
                    'expected_output_or_tests' => [
                        [
                            'label' => 'La sortie affiche le résultat exact 110',
                            'type'  => 'stdout_contains',
                            'value' => '110',
                        ],
                        [
                            'label' => 'La variable somme vaut 110',
                            'type'  => 'python_assert',
                            'value' => 'somme == 110',
                        ],
                    ],
                    'points' => 20,
                ],
            ],

            /* ==================== 2. HTML5 : STRUCTURE SÉMANTIQUE ==================== */
            [
                'slug'        => 'html5-structure-semantique',
                'language'    => 'html',
                'title'       => "HTML5 : Structure sémantique d'une page Web",
                'order_index' => 2,
                'documentation_md' => <<<'MD'
# Structure Sémantique en HTML5

HTML5 définit le **sens** et la **hiérarchie** du contenu d'une page web grâce à des balises sémantiques.

## 1. Balises structurantes essentielles
- `<header>` : en-tête de la page ou d'une section (titre principal, logo, navigation).
- `<main>` : contenu principal unique de la page.
- `<section>` / `<article>` : regroupement thématique cohérent.
- `<footer>` : pied de page (auteur, mentions, liens).

## 2. Titres, paragraphes et listes
```html
<header>
  <h1>Club Robotique du Lycée</h1>
  <p>Innover, programmer et construire ensemble.</p>
</header>
<main>
  <section>
    <h2>Nos ateliers</h2>
    <ul>
      <li>Algorithmique Python</li>
      <li>Développement Web</li>
      <li>Électronique Arduino</li>
    </ul>
  </section>
</main>
```

## 3. Bonnes pratiques d'accessibilité
- Utilisez un seul `<h1>` par page et respectez l'ordre des titres (`h1` → `h2` → `h3`).
- Renseignez toujours l'attribut `alt` sur les images (`<img src="..." alt="...">`).
MD,
                'tutorial_steps' => [
                    [
                        'title'        => 'Étape 1 : Créer un en-tête <header> et un titre <h1>',
                        'explanation'  => "Commencez par structurer le haut de la page avec `<header>` contenant `<h1>` et un sous-titre `<p>`.",
                        'starter_code' => [
                            'html' => "<header>\n  <h1>Mon Portfolio Scientifique</h1>\n  <p>Élève en classe d'Informatique</p>\n</header>\n",
                            'css'  => "body { font-family: system-ui, sans-serif; padding: 20px; background: #f8fafc; color: #0f172a; }\nheader { background: #1e293b; color: white; padding: 20px; border-radius: 12px; }\n",
                        ],
                    ],
                    [
                        'title'        => 'Étape 2 : Ajouter une section principale <main> et une liste <ul>',
                        'explanation'  => "Ajoutez `<main>` avec un titre `<h2>` et une liste à puces `<ul>` comportant au moins 3 `<li>`.",
                        'starter_code' => [
                            'html' => "<header>\n  <h1>Mon Portfolio Scientifique</h1>\n</header>\n<main>\n  <section>\n    <h2>Mes matières favorites</h2>\n    <ul>\n      <li>Informatique</li>\n      <li>Mathématiques</li>\n      <li>Physique-Chimie</li>\n    </ul>\n  </section>\n</main>\n",
                            'css'  => "body { font-family: system-ui, sans-serif; padding: 20px; }\nmain { margin-top: 16px; }\n",
                        ],
                    ],
                ],
                'exercise' => [
                    'title'           => "Exercice 2 : Page de présentation sémantique d'un projet",
                    'instructions_md' => <<<'MD'
Construisez une mini-page HTML5 sémantique présentant votre projet d'informatique :
1. Une balise `<header>` contenant un titre principal `<h1>`.
2. Une balise `<main>` contenant au moins une `<section>` avec un titre `<h2>` et un paragraphe `<p>`.
3. Une liste non ordonnée `<ul>` contenant **au moins 3 éléments `<li>`** (les fonctionnalités du projet).
4. Un pied de page `<footer>`.
MD,
                    'starter_code' => [
                        'html' => "<!-- Complétez la structure HTML5 ci-dessous -->\n<header>\n  <h1>Mon Projet Informatique</h1>\n</header>\n\n<main>\n  <!-- Ajoutez une section avec h2, p et une liste ul de 3 li -->\n</main>\n",
                        'css'  => "body { font-family: system-ui, sans-serif; margin: 0; padding: 20px; background: #f8fafc; color: #0f172a; }\nheader, footer { background: #0f172a; color: #f8fafc; padding: 16px; border-radius: 10px; }\nmain { margin: 16px 0; background: white; padding: 16px; border-radius: 10px; border: 1px solid #e2e8f0; }\n",
                    ],
                    'expected_output_or_tests' => [
                        ['label' => 'Présence de <header> avec un <h1>', 'type' => 'dom_exists', 'selector' => 'header h1'],
                        ['label' => 'Présence de <main> contenant une <section>', 'type' => 'dom_exists', 'selector' => 'main section'],
                        ['label' => 'Au moins 3 éléments <li> dans une liste <ul>', 'type' => 'dom_min_count', 'selector' => 'ul li', 'count' => 3],
                        ['label' => 'Présence d’un pied de page <footer>', 'type' => 'dom_exists', 'selector' => 'footer'],
                    ],
                    'points' => 20,
                ],
            ],

            /* ==================== 3. CSS : FLEXBOX & GRID ==================== */
            [
                'slug'        => 'css-flexbox-et-grid',
                'language'    => 'html_css',
                'title'       => 'CSS Moderne : Mise en page Flexbox & Grid',
                'order_index' => 3,
                'documentation_md' => <<<'MD'
# Mise en Page Moderne avec CSS Flexbox & Grid

## 1. Flexbox (alignement sur 1 axe)
Idéal pour les barres de navigation, boutons ou alignements horizontaux/verticaux :
```css
.navbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
}
```

## 2. CSS Grid (grilles à 2 dimensions)
Idéal pour organiser des cartes en colonnes régulières et responsives :
```css
.grille {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 16px;
}
```

## 3. Propriétés clés à retenir
- `gap` : espacement régulier entre les éléments enfants.
- `fr` : fraction de l'espace disponible dans une grille CSS.
- `border-radius` & `box-shadow` : finitions modernes des cartes.
MD,
                'tutorial_steps' => [
                    [
                        'title'        => 'Étape 1 : Aligner un en-tête avec Flexbox',
                        'explanation'  => "Utilisez `display: flex` et `justify-content: space-between` sur `.topbar`.",
                        'starter_code' => [
                            'html' => "<nav class=\"topbar\">\n  <strong>Espace Info</strong>\n  <span>Cours CSS</span>\n</nav>\n",
                            'css'  => ".topbar {\n  display: flex;\n  justify-content: space-between;\n  align-items: center;\n  padding: 14px 18px;\n  background: #1e1b4b;\n  color: white;\n  border-radius: 12px;\n  font-family: system-ui, sans-serif;\n}\n",
                        ],
                    ],
                    [
                        'title'        => 'Étape 2 : Créer une grille à 3 colonnes avec CSS Grid',
                        'explanation'  => "Appliquez `display: grid; grid-template-columns: repeat(3, 1fr); gap: 14px;` au conteneur `.grille`.",
                        'starter_code' => [
                            'html' => "<div class=\"grille\">\n  <article class=\"carte\"><h3>Python</h3><p>Algorithmique</p></article>\n  <article class=\"carte\"><h3>HTML5</h3><p>Structure</p></article>\n  <article class=\"carte\"><h3>CSS3</h3><p>Design</p></article>\n</div>\n",
                            'css'  => "body { font-family: system-ui, sans-serif; padding: 16px; background: #f1f5f9; }\n.grille {\n  display: grid;\n  grid-template-columns: repeat(3, 1fr);\n  gap: 14px;\n}\n.carte {\n  background: white;\n  padding: 16px;\n  border-radius: 12px;\n  box-shadow: 0 2px 8px rgba(15,23,42,0.08);\n}\n",
                        ],
                    ],
                ],
                'exercise' => [
                    'title'           => 'Exercice 3 : Tableau de bord en grille CSS Grid + Barre Flexbox',
                    'instructions_md' => <<<'MD'
Créez une mise en page moderne combinant **Flexbox** et **CSS Grid** :
1. Une barre `<nav class="topbar">` utilisant `display: flex`.
2. Un conteneur `<section class="grille">` utilisant `display: grid` et contenant **au moins 3 éléments `.carte`**.
3. Chaque `.carte` possède un titre `<h3>` et un paragraphe `<p>`.
MD,
                    'starter_code' => [
                        'html' => "<nav class=\"topbar\">\n  <strong>Tableau de bord</strong>\n  <span>Session 2026</span>\n</nav>\n\n<section class=\"grille\">\n  <article class=\"carte\"><h3>Module 1</h3><p>Python</p></article>\n  <article class=\"carte\"><h3>Module 2</h3><p>HTML5</p></article>\n  <article class=\"carte\"><h3>Module 3</h3><p>CSS Grid</p></article>\n</section>\n",
                        'css'  => "body { font-family: system-ui, sans-serif; padding: 16px; background: #f8fafc; }\n.topbar {\n  /* Ajoutez display: flex et l'alignement */\n  background: #0f172a;\n  color: white;\n  padding: 12px 16px;\n  border-radius: 10px;\n  margin-bottom: 16px;\n}\n.grille {\n  /* Ajoutez display: grid et 3 colonnes */\n  gap: 12px;\n}\n.carte {\n  background: white;\n  border: 1px solid #e2e8f0;\n  border-radius: 10px;\n  padding: 14px;\n}\n",
                    ],
                    'expected_output_or_tests' => [
                        ['label' => 'La barre .topbar utilise display: flex', 'type' => 'css_equals', 'selector' => '.topbar', 'property' => 'display', 'value' => 'flex'],
                        ['label' => 'Le conteneur .grille utilise display: grid', 'type' => 'css_equals', 'selector' => '.grille', 'property' => 'display', 'value' => 'grid'],
                        ['label' => 'Au moins 3 cartes .carte dans .grille', 'type' => 'dom_min_count', 'selector' => '.grille .carte', 'count' => 3],
                    ],
                    'points' => 20,
                ],
            ],
        ];

        foreach ($starterLessons as $item) {
            $exerciseData = $item['exercise'];
            unset($item['exercise']);

            $lesson = InfoLesson::firstOrCreate(
                ['slug' => $item['slug']],
                array_merge($item, [
                    'teacher_id'   => $owner->id,
                    'class_id'     => null,
                    'is_published' => true,
                ])
            );

            if ($lesson->exercises()->count() === 0) {
                InfoExercise::create(array_merge($exerciseData, [
                    'lesson_id' => $lesson->id,
                ]));
            }
        }
    }
}
