<?php

namespace App\Console\Commands;

use App\Services\Push\VapidKeyGenerator;
use Illuminate\Console\Command;

class GenerateVapidKeysCommand extends Command
{
    protected $signature = 'webpush:vapid
        {--write : Écrit ou met à jour directement VAPID_PUBLIC_KEY et VAPID_PRIVATE_KEY dans .env}';

    protected $description = 'Génère une paire de clés VAPID (EC P-256) pour les notifications Web Push PWA.';

    public function handle(): int
    {
        $keys = VapidKeyGenerator::generate();

        $this->info('Clés VAPID générées avec succès :');
        $this->line('VAPID_PUBLIC_KEY=' . $keys['publicKey']);
        $this->line('VAPID_PRIVATE_KEY=' . $keys['privateKey']);
        $this->line('VAPID_SUBJECT=' . config('services.webpush.subject', 'mailto:no-reply@takwa.com'));

        if ($this->option('write')) {
            $envPath = base_path('.env');
            if (!file_exists($envPath)) {
                $this->error("Fichier .env introuvable à {$envPath}.");
                return self::FAILURE;
            }

            $content = file_get_contents($envPath) ?: '';
            $pairs = [
                'VAPID_PUBLIC_KEY'  => $keys['publicKey'],
                'VAPID_PRIVATE_KEY' => $keys['privateKey'],
                'VAPID_SUBJECT'     => (string) config('services.webpush.subject', 'mailto:no-reply@takwa.com'),
            ];

            foreach ($pairs as $k => $v) {
                if (preg_match("/^{$k}=.*/m", $content)) {
                    $content = preg_replace("/^{$k}=.*/m", "{$k}={$v}", $content) ?? $content;
                } else {
                    $content = rtrim($content) . PHP_EOL . "{$k}={$v}" . PHP_EOL;
                }
            }

            file_put_contents($envPath, $content);
            $this->info('Variables VAPID enregistrées dans .env.');
        }

        return self::SUCCESS;
    }
}
