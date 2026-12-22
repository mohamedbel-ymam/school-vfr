<?php

namespace Database\Seeders;

use App\Services\Academy\AcademyTrackImporter;
use Illuminate\Database\Seeder;

class AcademyTracksSeeder extends Seeder
{
    public function run(): void
    {
        $files = [
            database_path('data/web_track.json'),
            database_path('data/python_track.json'),
        ];

        /** @var AcademyTrackImporter $importer */
        $importer = app(AcademyTrackImporter::class);

        foreach ($files as $file) {
            if (is_file($file)) {
                $importer->importFile($file);
            }
        }

        $this->call(AcademySessionDocsSeeder::class);
    }
}
