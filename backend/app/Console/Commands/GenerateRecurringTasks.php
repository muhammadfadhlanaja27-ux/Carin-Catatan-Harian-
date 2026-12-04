<?php

namespace App\Console\Commands;

use App\Services\RecurringTaskService;
use Illuminate\Console\Command;

class GenerateRecurringTasks extends Command
{
    protected $signature = 'recurring:generate';
    protected $description = 'Generate instance tugas berulang untuk 30 hari ke depan (Asia/Jakarta)';

    public function handle(RecurringTaskService $service): int
    {
        $result = $service->generateAllUpcomingInstances();

        $this->info("Generated {$result['generated']} instance tugas berulang.");

        if (!empty($result['errors'])) {
            foreach ($result['errors'] as $error) {
                $this->warn("Error: {$error['task_title']} - {$error['error']}");
            }
        }

        return self::SUCCESS;
    }
}
