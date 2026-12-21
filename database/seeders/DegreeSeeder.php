<?php

namespace Database\Seeders;

use App\Models\Degree;
use Illuminate\Database\Seeder;

class DegreeSeeder extends Seeder
{
    public function run(): void
    {
        $degrees = [
            ['slug' => 'college-3eme', 'name' => '3ème Année Collège', 'description' => 'Cycle Collégial', 'position' => 1],
            ['slug' => 'tronc-commun', 'name' => 'Tronc Commun', 'description' => 'Cycle Secondaire', 'position' => 2],
            ['slug' => 'bac1-se',      'name' => '1ère Année Bac (Sciences Éxperimentales)', 'description' => 'Bac 1 SE', 'position' => 3],
            ['slug' => 'bac1-sm',      'name' => '1ère Année Bac (Sciences Mathématiques)', 'description' => 'Bac 1 SM', 'position' => 4],
            ['slug' => 'bac2',         'name' => '2ème Année Bac', 'description' => 'Cycle Secondaire — 2ème Année Bac', 'position' => 5],
        ];

        foreach ($degrees as $deg) {
            Degree::updateOrCreate(
                ['slug' => $deg['slug']],
                [
                    'name'        => $deg['name'],
                    'description' => $deg['description'] ?? null,
                    'position'    => $deg['position'],
                ]
            );
        }
    }
}
