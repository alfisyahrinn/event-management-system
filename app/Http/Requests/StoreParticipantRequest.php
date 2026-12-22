<?php

declare(strict_types=1);

namespace App\Http\Requests;

use App\Enums\ParticipantCategory;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

final class StoreParticipantRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:255'],
            'badge' => ['required', 'string', 'max:32'],
            'unit_kerja' => ['required', 'string', 'max:120'],
            'card_number' => ['nullable', 'string', 'max:32'],
            'category' => ['required', Rule::enum(ParticipantCategory::class)],
            'is_active' => ['sometimes', 'boolean'],
        ];
    }

    /** @return array<string, string> */
    public function messages(): array
    {
        return [
            'name.required' => 'Nama, Badge, dan Unit Kerja wajib diisi.',
            'badge.required' => 'Nama, Badge, dan Unit Kerja wajib diisi.',
            'unit_kerja.required' => 'Nama, Badge, dan Unit Kerja wajib diisi.',
        ];
    }
}
