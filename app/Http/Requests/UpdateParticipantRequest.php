<?php

declare(strict_types=1);

namespace App\Http\Requests;

use App\Enums\ParticipantCategory;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

final class UpdateParticipantRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'name' => ['sometimes', 'required', 'string', 'max:255'],
            'badge' => ['sometimes', 'required', 'string', 'max:32'],
            'unit_kerja' => ['sometimes', 'required', 'string', 'max:120'],
            'card_number' => ['sometimes', 'nullable', 'string', 'max:32'],
            'category' => ['sometimes', 'required', Rule::enum(ParticipantCategory::class)],
            'is_active' => ['sometimes', 'boolean'],
        ];
    }
}
