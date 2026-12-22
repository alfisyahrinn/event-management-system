<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Http\Requests\ImportParticipantsRequest;
use App\Services\EventService;
use App\Services\ParticipantImportService;
use Illuminate\Http\JsonResponse;

final class ParticipantImportController extends Controller
{
    public function __construct(
        private readonly ParticipantImportService $import,
        private readonly EventService $events,
    ) {}

    /** The Excel file was already read in the browser; this receives its rows and answers with the counts. */
    public function store(ImportParticipantsRequest $request): JsonResponse
    {
        $counts = $this->import->import($this->events->active(), $request->validated('rows'), $request->validated('strategy'));

        return response()->json($counts);
    }
}
