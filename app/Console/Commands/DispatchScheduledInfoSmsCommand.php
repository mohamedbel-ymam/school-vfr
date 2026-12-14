<?php

namespace App\Console\Commands;

use App\Jobs\SendInfoGroupSmsJob;
use App\Models\InfoSmsSchedule;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

class DispatchScheduledInfoSmsCommand extends Command
{
    protected $signature = 'info-sms:dispatch-due';

    protected $description = 'Déclenche les notifications SMS automatiques arrivées à échéance pour les séances d\'informatique.';

    public function handle(): int
    {
        $claimedIds = DB::transaction(function () {
            $due = InfoSmsSchedule::query()
                ->where('auto_enabled', true)
                ->where('status', InfoSmsSchedule::STATUS_PENDING)
                ->where('send_at', '<=', now())
                ->orderBy('send_at')
                ->lockForUpdate()
                ->get();

            $ids = [];
            foreach ($due as $schedule) {
                $schedule->update(['status' => InfoSmsSchedule::STATUS_PROCESSING]);
                $ids[] = $schedule->id;
            }
            return $ids;
        });

        if (empty($claimedIds)) {
            $this->line('Aucun SMS programmé à envoyer pour le moment.');
            return self::SUCCESS;
        }

        foreach ($claimedIds as $id) {
            SendInfoGroupSmsJob::dispatch($id);
        }

        $this->info(count($claimedIds) . ' programmation(s) SMS traitée(s).');
        return self::SUCCESS;
    }
}
