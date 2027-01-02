<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use Illuminate\Support\Facades\File;

class ClearLogs extends Command
{
    protected $signature = 'log:clear {--force : Confirm deletion of all log files without interactive prompt}';
    protected $description = 'Clear all log files (protected by confirmation / --force)';

    public function handle(): int
    {
        if (!$this->option('force')) {
            if (!$this->input->isInteractive() || !$this->confirm('Voulez-vous vraiment supprimer tous les fichiers de logs dans storage/logs ?')) {
                $this->warn('Opération annulée. Utilisez --force pour confirmer.');
                return self::FAILURE;
            }
        }

        $logPath = storage_path('logs');
        File::cleanDirectory($logPath);

        $this->info('Logs have been cleared!');
        return self::SUCCESS;
    }
}
