<?php

declare(strict_types=1);

namespace App\Http\Requests;

use App\Enums\ParticipantCategory;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

final class ImportParticipantsRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'strategy' => ['required', Rule::in(['SKIP', 'UPDATE'])],
            'rows' => ['required', 'array', 'min:1', 'max:5000'],
            'rows.*.name' => ['required', 'string', 'max:255'],
            'rows.*.badge' => ['required', 'string', 'max:32'],
            'rows.*.unit_kerja' => ['required', 'string', 'max:120'],
            'rows.*.card_number' => ['nullable', 'string', 'max:32'],
            'rows.*.category' => ['required', Rule::enum(ParticipantCategory::class)],
            'rows.*.eligible' => ['nullable', 'boolean'], // absent = Ya (new rows) / unchanged (existing rows)
        ];
    }
}
