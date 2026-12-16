<?php

namespace App\Console\Commands;

use App\Services\Academy\AcademyTrackImporter;
use Illuminate\Console\Command;

class ImportAcademyTracksCommand extends Command
{
    protected $signature = 'academy:import
                            {path? : Chemin vers un fichier JSON ou un dossier contenant des parcours (défaut : database/data/web_track.json et python_track.json)}';

    protected $description = 'Importe (de façon idempotente) les parcours, séances, énigmes, supports prof, mémos et tâches de l\'Académie depuis JSON.';

    public function handle(AcademyTrackImporter $importer): int
    {
        $target = $this->argument('path');

        $files = [];
        if ($target) {
            if (is_dir($target)) {
                $files = glob(rtrim($target, '/\\') . DIRECTORY_SEPARATOR . '*.json') ?: [];
                sort($files);
            } elseif (is_file($target)) {
                $files = [$target];
            } else {
                $this->error("Chemin introuvable : {$target}");
                return self::FAILURE;
            }
        } else {
            foreach ([database_path('data/web_track.json'), database_path('data/python_track.json')] as $defaultFile) {
                if (is_file($defaultFile)) {
                    $files[] = $defaultFile;
                }
            }
        }

        if (empty($files)) {
            $this->warn('Aucun fichier JSON de parcours trouvé.');
            return self::SUCCESS;
        }

        $totalTracks   = 0;
        $totalSessions = 0;
        $totalTasks    = 0;

        foreach ($files as $file) {
            $stats = $importer->importFile($file);
            $totalTracks   += $stats['tracks'];
            $totalSessions += $stats['sessions'];
            $totalTasks    += $stats['tasks'];

            $this->info(sprintf(
                'Importé %s : %d parcours, %d séance(s), %d tâche(s).',
                basename($file),
                $stats['tracks'],
                $stats['sessions'],
                $stats['tasks']
            ));
        }

        $this->newLine();
        $this->info("Total importé : {$totalTracks} parcours, {$totalSessions} séances, {$totalTasks} tâches.");

        return self::SUCCESS;
    }
}
