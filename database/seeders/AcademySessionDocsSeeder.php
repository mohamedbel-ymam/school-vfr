<?php

namespace Database\Seeders;

use App\Models\AcademyHelpResource;
use App\Models\AcademySession;
use App\Models\AcademyTrack;
use Illuminate\Database\Seeder;

class AcademySessionDocsSeeder extends Seeder
{
    public function run(): void
    {
        $catalog = $this->documentationCatalog();

        foreach ($catalog as $trackSlug => $sessionsMap) {
            $track = AcademyTrack::where('slug', $trackSlug)->first();
            if (!$track) {
                continue;
            }

            foreach ($sessionsMap as $orderIndex => $docs) {
                $session = AcademySession::where('track_id', $track->id)
                    ->where('order_index', $orderIndex)
                    ->first();

                if (!$session) {
                    continue;
                }

                foreach ($docs as $idx => $doc) {
                    AcademyHelpResource::updateOrCreate(
                        [
                            'academy_session_id' => $session->id,
                            'academy_session_task_id' => null,
                            'type' => AcademyHelpResource::TYPE_SESSION_DOC,
                            'order_index' => $idx + 1,
                        ],
                        [
                            'level' => 1,
                            'title' => $doc['title'],
                            'xp_cost' => $doc['xp_cost'],
                            'content' => $doc['content'],
                        ]
                    );
                }
            }
        }
    }

    /**
     * Documentation ciblée par séance (coûte des XP).
     * Montre la syntaxe exacte et les cas d'usage des balises / concepts demandés
     * dans les quêtes, sans donner la solution copier-coller des exercices.
     *
     * @return array<string, array<int, array<int, array{title:string, xp_cost:int, content:string}>>>
     */
    private function documentationCatalog(): array
    {
        return [
            'web-html-css' => [
                1 => [
                    [
                        'title' => 'Balise <a> : créer des liens & usages de href',
                        'xp_cost' => 15,
                        'content' => <<<'MD'
### Syntaxe de la balise `<a>` (Anchor / Lien)
La balise `<a>` rend un texte ou un élément cliquable. L'attribut **`href`** indique la destination.

```html
<!-- 1. Lien vers un site externe (toujours mettre https://) -->
<a href="https://developer.mozilla.org">Documentation MDN</a>

<!-- 2. Ouvrir dans un nouvel onglet -->
<a href="https://example.com" target="_blank" rel="noopener">Ouvrir ailleurs</a>

<!-- 3. Lien vers une autre page locale du même dossier -->
<a href="contact.html">Aller à la page Contact</a>

<!-- 4. Retour vers la page d'accueil -->
<a href="index.html">Retour accueil</a>
```

**Points clés :**
- L'attribut `href="..."` s'écrit toujours dans la **balise ouvrante** `<a ...>`.
- Le texte affiché à l'utilisateur se place **entre** `<a>` et `</a>`.
- Pour relier 2 fichiers locaux, ils doivent être dans le même dossier (ou indiquer le sous-dossier `pages/info.html`).
MD,
                    ],
                    [
                        'title' => 'Structure HTML5, titres <h1>..<h6> & mise en valeur',
                        'xp_cost' => 15,
                        'content' => <<<'MD'
### Squelette minimal d'une page HTML5
```html
<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8">
  <title>Titre de l'onglet</title>
</head>
<body>
  <h1>Titre principal (1 seul par page)</h1>
  <h2>Sous-titre de section</h2>
  <p>Un paragraphe avec un mot <strong>important (gras)</strong> et un mot <em>accentué (italique)</em>.</p>
</body>
</html>
```

**À retenir :**
- Tout ce qui est visible dans la page se met dans `<body>...</body>`.
- `<strong>` indique une importance forte (rendu gras) et `<em>` une emphase (rendu italique).
MD,
                    ],
                    [
                        'title' => 'Balises Médias : <img>, <audio> & <video>',
                        'xp_cost' => 20,
                        'content' => <<<'MD'
### Insérer une image (`<img>`)
`<img>` est une balise **auto-fermante** (pas de `</img>`).
```html
<img src="photo.jpg" alt="Description obligatoire si l'image ne charge pas" width="320">
```

### Insérer un son (`<audio>`) ou une vidéo (`<video>`)
L'attribut **`controls`** affiche les boutons Lecture / Pause / Volume.
```html
<audio controls src="son.mp3">
  Votre navigateur ne supporte pas l'audio.
</audio>

<video controls width="400">
  <source src="extrait.mp4" type="video/mp4">
</video>
```
MD,
                    ],
                ],
                2 => [
                    [
                        'title' => 'Attribut style="" : couleurs, polices & alignement',
                        'xp_cost' => 15,
                        'content' => <<<'MD'
### Appliquer plusieurs propriétés dans `style="..."`
Chaque règle suit le modèle `propriete: valeur;` séparée par un **point-virgule** `;`.

```html
<h1 style="color: crimson; text-align: center; font-family: Verdana, sans-serif;">
  Titre centré
</h1>

<p style="background-color: #fef08a; color: #1e293b; font-family: Courier, monospace; font-size: 18px;">
  Paragraphe mis en valeur
</p>

<div style="text-align: right;">
  <a href="https://example.com">Lien aligné à droite</a>
</div>
```

**Astuce :** `text-align: right;` sur une balise inline comme `<a>` ne suffit pas toujours — mets-le sur son parent (`<p>` ou `<div>`).
MD,
                    ],
                    [
                        'title' => 'Listes <ul>, <ol>, <li> & listes imbriquées',
                        'xp_cost' => 15,
                        'content' => <<<'MD'
### Liste à puces (`<ul>`) et numérotée (`<ol>`)
```html
<ul>
  <li>Premier élément</li>
  <li>Deuxième élément</li>
</ul>
```

### Imbriquer une sous-liste correctement
La sous-liste `<ul>` doit être placée **à l'intérieur** d'un `<li>` (avant sa fermeture `</li>`) !
```html
<ul>
  <li>Catégorie A
    <ul>
      <li>Sous-élément A1</li>
      <li>Sous-élément A2</li>
    </ul>
  </li>
  <li>Catégorie B
    <ul>
      <li>Sous-élément B1</li>
    </ul>
  </li>
</ul>
```
MD,
                    ],
                ],
                3 => [
                    [
                        'title' => 'Tableaux HTML : <table>, <tr>, <th>, <td>, colspan & rowspan',
                        'xp_cost' => 15,
                        'content' => <<<'MD'
### Anatomie d'un tableau HTML
- `<table>` : le tableau complet
- `<tr>` : une ligne (*table row*)
- `<th>` : cellule d'en-tête (gras/centré)
- `<td>` : cellule de donnée

```html
<table style="border: 2px solid #0f172a; border-collapse: collapse;">
  <tr>
    <th colspan="2" style="border: 1px solid #0f172a;">Fusion sur 2 colonnes</th>
    <th style="border: 1px solid #0f172a;">Colonne 3</th>
  </tr>
  <tr>
    <td rowspan="2" style="border: 1px solid #0f172a;">Fusion sur 2 lignes</td>
    <td style="border: 1px solid #0f172a;">Ligne 2, Col 2</td>
    <td style="border: 1px solid #0f172a;">Ligne 2, Col 3</td>
  </tr>
  <tr>
    <!-- Pas besoin de 1re cellule ici : occupée par rowspan="2" au-dessus -->
    <td style="border: 1px solid #0f172a;">Ligne 3, Col 2</td>
    <td style="border: 1px solid #0f172a;">Ligne 3, Col 3</td>
  </tr>
</table>
```
MD,
                    ],
                    [
                        'title' => 'Conteneurs <div> (class / id) & premiers formulaires',
                        'xp_cost' => 15,
                        'content' => <<<'MD'
### Grouper des éléments avec `<div>`
- **`class`** peut être réutilisée sur plusieurs blocs.
- **`id`** doit être **unique** sur toute la page.

```html
<div class="carte" id="zone-form" style="border: 2px solid #2563eb; padding: 12px;">
  <form>
    <label for="champ-nom">Nom :</label>
    <input id="champ-nom" type="text" name="nom">
  </form>
</div>
```
MD,
                    ],
                ],
                4 => [
                    [
                        'title' => 'Formulaires avancés : <input>, radio, checkbox & contraintes',
                        'xp_cost' => 15,
                        'content' => <<<'MD'
### Attributs essentiels d'un `<form>`
```html
<form action="/envoi" method="POST">
  <input type="text" name="pseudo" placeholder="Ex: Sara" required maxlength="15">
  <input type="email" name="email" placeholder="nom@domaine.com" required>
  <input type="password" name="mdp" required>
  <input type="date" name="naissance">
  <input type="number" name="age" min="10" max="99">
  <input type="file" name="avatar">

  <!-- Boutons radio : MÊME attribut name pour n'en choisir qu'un seul -->
  <label><input type="radio" name="option" value="A"> Option A</label>
  <label><input type="radio" name="option" value="B"> Option B</label>

  <!-- Case à cocher -->
  <label><input type="checkbox" name="accord" required> J'accepte</label>

  <input type="reset" value="Réinitialiser">
  <input type="submit" value="Valider">
</form>
```
MD,
                    ],
                    [
                        'title' => 'Balises sémantiques HTML5 & liens d\'ancres (#id)',
                        'xp_cost' => 15,
                        'content' => <<<'MD'
### Structure sémantique complète
```html
<header>
  <h1>Mon Journal</h1>
  <nav>
    <a href="#actu-1">Article 1</a>
    <a href="#actu-2">Article 2</a>
  </nav>
</header>

<main>
  <section>
    <article id="actu-1"><h2>Premier sujet</h2><p>...</p></article>
    <article id="actu-2"><h2>Deuxième sujet</h2><p>...</p></article>
  </section>
  <aside>Liens complémentaires</aside>
</main>

<footer>© 2026</footer>
```
**Ancre interne :** `href="#actu-1"` saute directement vers l'élément ayant `id="actu-1"`.
MD,
                    ],
                ],
                5 => [
                    [
                        'title' => 'Lier style.css, sélecteurs (.classe / #id) & couleurs RGBA',
                        'xp_cost' => 15,
                        'content' => <<<'MD'
### Relier un fichier CSS externe (dans `<head>`)
```html
<link rel="stylesheet" href="style.css">
```

### Sélecteurs & transparences
```css
body {
  background-image: url("fond.jpg");
  background-repeat: no-repeat;
  background-size: cover;
  background-attachment: fixed; /* Image figée au scroll */
}

.carte {
  background-color: rgba(255, 255, 255, 0.18); /* Blanc à 18% d'opacité */
  backdrop-filter: blur(8px);                  /* Effet verre dépoli */
}

#pied-de-page {
  color: #38bdf8;
}
```
MD,
                    ],
                ],
                6 => [
                    [
                        'title' => 'Box Model, position (relative/absolute/fixed) & z-index',
                        'xp_cost' => 20,
                        'content' => <<<'MD'
### Box Model & `box-sizing`
```css
.carte {
  width: 300px;
  padding: 20px;        /* Espace intérieur */
  border: 3px solid #334155;
  margin: 30px;         /* Espace extérieur */
  box-sizing: border-box;
}
```

### Superposer un badge ou du texte (Parent `relative` + Enfant `absolute`)
```css
.bouton-parent {
  position: relative;   /* Point de repère pour l'enfant */
  display: inline-block;
}

.badge-enfant {
  position: absolute;
  top: -8px;
  right: -8px;
  z-index: 10;          /* Passe devant les éléments de z-index inférieur */
}
```
**Barre fixe :** `position: fixed; top: 0; left: 0; width: 100%; z-index: 50;`
MD,
                    ],
                ],
                7 => [
                    [
                        'title' => 'Pseudo-classes (:hover, :active, :focus) & CSS Grid',
                        'xp_cost' => 20,
                        'content' => <<<'MD'
### Pseudo-classes interactives (sans espace avant `:`)
```css
a:hover { color: #f59e0b; }
button:active { transform: scale(0.96); }
input:focus { outline: none; border: 2px solid #2563eb; }
```

### CSS Grid : colonnes, gap et fusion (`grid-column` / `grid-row`)
```css
.grille {
  display: grid;
  grid-template-columns: repeat(3, 1fr); /* 3 colonnes égales */
  gap: 20px;
}

.large { grid-column: 1 / 3; } /* Ligne 1 à 3 = 2 colonnes */
.haute { grid-row: 1 / 3; }    /* Ligne 1 à 3 = 2 rangées */
```
MD,
                    ],
                ],
                8 => [
                    [
                        'title' => 'Flexbox : alignement, centrage, wrap & order',
                        'xp_cost' => 20,
                        'content' => <<<'MD'
### Propriétés sur le conteneur parent
```css
.barre-nav {
  display: flex;
  justify-content: space-between; /* Axe horizontal */
  align-items: center;            /* Axe vertical */
}

.boite-centree {
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  height: 400px;
}

.galerie {
  display: flex;
  flex-wrap: wrap;                /* Passe à la ligne automatiquement */
  gap: 16px;
}
```
### Réordonner sans modifier le HTML
```css
.carte-mise-en-avant {
  order: -1; /* Passe avant les éléments par défaut (order: 0) */
}
```
MD,
                    ],
                ],
                9 => [
                    [
                        'title' => 'Transitions, transform & Media Queries (@media)',
                        'xp_cost' => 20,
                        'content' => <<<'MD'
### Transitions fluides (à mettre sur l'état normal, pas seulement `:hover`)
```css
.carte {
  transition: transform 0.3s ease, border-color 0.3s ease;
}

.carte:hover {
  transform: translateY(-8px) scale(1.03);
  border-color: #6366f1;
}
```

### Media Query pour mobile
N'oublie pas `<meta name="viewport" content="width=device-width, initial-scale=1.0">` dans `<head>`.
```css
@media (max-width: 768px) {
  .grille-cartes {
    flex-direction: column;
    grid-template-columns: 1fr;
  }
}
```
MD,
                    ],
                ],
            ],

            'python-vers-web' => [
                1 => [
                    [
                        'title' => 'input(), conversion int() & opérateurs // et %',
                        'xp_cost' => 15,
                        'content' => <<<'MD'
### Lire une donnée utilisateur (`input`)
`input()` renvoie **toujours** une chaîne de caractères (`str`). Pour faire des calculs, convertis avec `int()`.
```python
prenom = input("Prénom : ")
nb = int(input("Entrez un entier : "))
print("Bonjour", prenom, "- double :", nb * 2)
```

### Division entière `//` et reste `%` (modulo)
Très utile pour découper des quantités (ex: minutes et secondes) :
```python
total = 135
paquets = total // 60   # 2 (combien de fois 60 tient dans 135)
reste = total % 60      # 15 (ce qu'il reste après les paquets)
```
MD,
                    ],
                ],
                2 => [
                    [
                        'title' => 'Types (float, str) & répétition de chaînes (*)',
                        'xp_cost' => 15,
                        'content' => <<<'MD'
### Décimaux avec `float()` et concaténation
Utilise un **point** (`.`) pour les décimaux en Python, jamais une virgule.
```python
val = float(input("Valeur décimale : "))
print("Type :", type(val))
print("Résultat : " + str(round(val, 2)))
```

### Répéter des caractères avec `*`
```python
print("=" * 25)           # Affiche 25 fois '='
espaces = " " * 4
etoiles = "*" * 3
print(espaces + etoiles)
```
MD,
                    ],
                ],
                3 => [
                    [
                        'title' => 'Conditions if / elif / else & opérateurs logiques',
                        'xp_cost' => 15,
                        'content' => <<<'MD'
### Syntaxe et intervalles
```python
n = int(input("Nombre : "))
if n == 0:
    print("Zéro")
elif 1 <= n <= 10:
    print("Entre 1 et 10")
elif n > 10 or n < -10:
    print("Loin de zéro")
else:
    print("Autre cas")
```

**Points d'attention :**
- `==` compare deux valeurs, `=` affecte une variable.
- Toujours terminer `if`, `elif` et `else` par `:` et indenter le bloc de **4 espaces**.
MD,
                    ],
                ],
                4 => [
                    [
                        'title' => 'Boucles for/range, while, break, continue & random',
                        'xp_cost' => 15,
                        'content' => <<<'MD'
### `range(debut, fin_exclue, pas)` et affichage sur une ligne
```python
for i in range(1, 10, 2):     # 1, 3, 5, 7, 9
    print(i, end=" ")         # Reste sur la même ligne
```

### `while`, `continue`, `break` et nombre aléatoire
```python
import random
secret = random.randint(1, 50)

while True:
    x = int(input("Essai : "))
    if x < 0:
        continue              # Ignore ce tour et redemande
    if x == secret:
        break                 # Sort immédiatement de la boucle
```
**Astuce mot de passe :** `any(c.isdigit() for c in texte)` renvoie `True` si au moins un caractère est un chiffre.
MD,
                    ],
                ],
                5 => [
                    [
                        'title' => 'Listes : append, indexation négative, sort & statistiques',
                        'xp_cost' => 15,
                        'content' => <<<'MD'
### Construire et inspecter une liste
```python
vals = []
vals.append(14)
vals.append(9)

premier = vals[0]
dernier = vals[-1]            # Indice -1 = dernier élément
taille = len(vals)
```

### Fonctions intégrées utiles
```python
total = sum(vals)
plus_grand = max(vals)
plus_petit = min(vals)
moyenne = total / len(vals)

vals.sort()                   # Trie sur place (ne renvoie rien !)
```
MD,
                    ],
                ],
                6 => [
                    [
                        'title' => 'Fonctions def / return & méthodes de texte (split, strip, replace)',
                        'xp_cost' => 15,
                        'content' => <<<'MD'
### Définir et réutiliser une fonction avec `return`
```python
def formater(chaine):
    propre = chaine.strip().lower()
    return propre

resultat = formater("   Bonjour   ")
```

### Découper et transformer une chaîne
```python
morceaux = "cle:valeur;autre:12".split(";")  # Liste de blocs
cle, val = "cle:valeur".split(":")           # Sépare en 2 variables
phrase = " ".join(["Un", "deux", "trois"])   # Recompose en texte
```
MD,
                    ],
                ],
                7 => [
                    [
                        'title' => 'Dictionnaires & listes de dictionnaires',
                        'xp_cost' => 15,
                        'content' => <<<'MD'
### Créer, modifier et ajouter une clé
```python
element = {"nom": "Cahier", "prix": 15.0, "stock": 8}
print(element["nom"])
element["stock"] -= 1         # Modifie la valeur
element["categorie"] = "Papeterie"  # Ajoute une nouvelle clé
```

### Parcourir une liste de dictionnaires
```python
catalogue = [
    {"nom": "A", "note": 14},
    {"nom": "B", "note": 9},
]
for item in catalogue:
    print(item["nom"], "->", item["note"])
```
MD,
                    ],
                ],
                8 => [
                    [
                        'title' => 'Lire et écrire un fichier JSON (json.dump & json.load)',
                        'xp_cost' => 20,
                        'content' => <<<'MD'
### Sauvegarder (`"w"`) et charger (`"r"`) avec `with open(...)`
```python
import json

# Écrire dans un fichier JSON lisible avec accents
with open("mon_fichier.json", "w", encoding="utf-8") as f:
    json.dump(ma_liste, f, ensure_ascii=False, indent=4)

# Lire le fichier JSON
with open("mon_fichier.json", "r", encoding="utf-8") as f:
    donnees = json.load(f)
```
**Important :** `"w"` écrase l'ancien contenu — si tu veux *ajouter* un élément, charge d'abord la liste (`json.load`), fais `.append(...)`, puis re-sauvegarde (`json.dump`).
MD,
                    ],
                ],
                9 => [
                    [
                        'title' => 'Exceptions try / except / finally & boucle de saisie sûre',
                        'xp_cost' => 20,
                        'content' => <<<'MD'
### Attraper plusieurs erreurs précises
```python
try:
    x = float(input("Nombre : "))
    res = 100 / x
except ValueError:
    print("Saisie non numérique.")
except ZeroDivisionError:
    print("Division par zéro interdite.")
finally:
    print("Bloc exécuté dans tous les cas.")
```

### Redemander tant que la saisie est invalide
```python
while True:
    try:
        n = float(input("Montant positif : "))
        if n > 0:
            break
    except ValueError:
        print("Entrez un nombre valide.")
```
MD,
                    ],
                ],
                10 => [
                    [
                        'title' => 'Modularité : importer un fichier Python local',
                        'xp_cost' => 15,
                        'content' => <<<'MD'
### Importer depuis un fichier du même dossier
Supposons deux fichiers dans le même dossier : `outils.py` et `main.py`.

```python
# Option 1 : importer tout le module
import outils
outils.ma_fonction()

# Option 2 : importer des fonctions précises
from outils import fonction_a, fonction_b
fonction_a()
```
**Règle d'or :** évite de mettre des `input()` ou `print()` de menu dans `moteur.py` : garde la logique pure dans le moteur et l'interface dans `main.py`.
MD,
                    ],
                ],
                11 => [
                    [
                        'title' => 'HTML + CSS rapide pour une page Web d\'inventaire',
                        'xp_cost' => 15,
                        'content' => <<<'MD'
### Formulaire + Tableau + Badges de statut
```html
<form>
  <input type="text" name="nom" placeholder="Nom" required>
  <input type="number" step="0.01" name="prix" placeholder="Prix">
  <button type="submit">Ajouter</button>
</form>

<table>
  <tr><th>Nom</th><th>Statut</th></tr>
  <tr>
    <td>Exemple</td>
    <td><span class="badge-ok">En stock</span></td>
  </tr>
</table>
```
```css
.badge-ok { background: #dcfce7; color: #166534; padding: 2px 8px; border-radius: 999px; }
.badge-ko { background: #fee2e2; color: #991b1b; padding: 2px 8px; border-radius: 999px; }
```
MD,
                    ],
                ],
                12 => [
                    [
                        'title' => 'Routes Flask, dossier templates/ & variables render_template',
                        'xp_cost' => 20,
                        'content' => <<<'MD'
### Déclarer plusieurs routes & passer des données au HTML
```python
from flask import Flask, render_template

app = Flask(__name__)

@app.route("/")
def index():
    items = ["Alpha", "Beta"]
    return render_template("index.html", titre="Accueil", elements=items)

@app.route("/info")
def info():
    return render_template("info.html")
```
**Piège classique :** Flask cherche automatiquement les fichiers HTML dans un dossier nommé exactement **`templates/`** (avec un `s`), au même niveau que `app.py`.
MD,
                    ],
                ],
                13 => [
                    [
                        'title' => 'Flask POST (request.form + redirect) & boucles Jinja2',
                        'xp_cost' => 20,
                        'content' => <<<'MD'
### Recevoir un formulaire POST dans Flask
```python
from flask import Flask, render_template, request, redirect

@app.route("/action", methods=["POST"])
def action():
    valeur = request.form["nom_du_champ"]   # Correspond à name="..." dans <input>
    # Traitement + sauvegarde JSON...
    return redirect("/")                    # Évite le double envoi au F5 !
```

### Afficher une liste dynamique en Jinja2 (`templates/index.html`)
```html
{% for item in liste %}
  <li>{{ item.nom }} — {{ item.prix }} DH</li>
{% endfor %}
```
MD,
                    ],
                ],
            ],
        ];
    }
}
