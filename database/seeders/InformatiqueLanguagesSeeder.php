<?php

namespace Database\Seeders;

use App\Models\InformatiqueLanguage;
use Illuminate\Database\Seeder;

class InformatiqueLanguagesSeeder extends Seeder
{
    public function run(): void
    {
        $defaults = [
            [
                'slug'           => 'html',
                'name'           => 'HTML',
                'editor_mode'    => 'html',
                'file_extension' => '.html',
                'execution_mode' => InformatiqueLanguage::EXEC_BROWSER_PREVIEW,
                'piston_runtime' => null,
                'is_active'      => true,
                'order_index'    => 1,
                'starter_code'   => <<<'HTML'
<!DOCTYPE html>
<html lang="fr">
<body>
  <div class="carte">
    <h1>Bonjour Takwa !</h1>
    <p>Écris ton code HTML ici puis clique sur « Exécuter » pour voir l'aperçu.</p>
  </div>
</body>
</html>
HTML,
            ],
            [
                'slug'           => 'css',
                'name'           => 'CSS',
                'editor_mode'    => 'css',
                'file_extension' => '.css',
                'execution_mode' => InformatiqueLanguage::EXEC_BROWSER_PREVIEW,
                'piston_runtime' => null,
                'is_active'      => true,
                'order_index'    => 2,
                'starter_code'   => <<<'CSS'
body {
  font-family: system-ui, sans-serif;
  background: #f8fafc;
  padding: 24px;
}

.carte {
  background: white;
  border-radius: 16px;
  padding: 20px;
  border: 1px solid #e2e8f0;
}

h1 {
  color: #4f46e5;
}
CSS,
            ],
            [
                'slug'           => 'python',
                'name'           => 'Python',
                'editor_mode'    => 'python',
                'file_extension' => '.py',
                'execution_mode' => InformatiqueLanguage::EXEC_PISTON_API,
                'piston_runtime' => 'python',
                'is_active'      => true,
                'order_index'    => 3,
                'starter_code'   => <<<'PY'
# Éditeur Python 3
nom = "Takwa"
print(f"Bonjour {nom} ! Prêt pour ta quête de l'Académie ?")
PY,
            ],
        ];

        foreach ($defaults as $row) {
            InformatiqueLanguage::updateOrCreate(
                ['slug' => $row['slug']],
                $row
            );
        }
    }
}
