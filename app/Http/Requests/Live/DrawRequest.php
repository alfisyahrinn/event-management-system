<?php

declare(strict_types=1);

namespace App\Http\Requests\Live;

use App\Enums\DrawMode;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

final class DrawRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'prize_id' => ['required', 'integer', Rule::exists('prizes', 'id')],
            'slot_index' => ['required', 'integer', 'between:0,998'],
            'mode' => ['sometimes', 'nullable', Rule::enum(DrawMode::class)],
        ];
    }

    /** @return array<string, string> */
    public function messages(): array
    {
        return ['prize_id.exists' => 'Kategori hadiah tidak ditemukan.'];
    }
}
