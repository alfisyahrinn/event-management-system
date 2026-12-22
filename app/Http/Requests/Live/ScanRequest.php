<?php

declare(strict_types=1);

namespace App\Http\Requests\Live;

use Illuminate\Foundation\Http\FormRequest;

final class ScanRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            // May be empty: the reader sometimes sends nothing, and the answer is then "card not registered".
            'card_number' => ['present', 'nullable', 'string', 'max:64'],
            'desk_name' => ['sometimes', 'nullable', 'string', 'max:100'],
        ];
    }

    public function deskName(): string
    {
        return $this->filled('desk_name') ? $this->string('desk_name')->toString() : 'Pos Absensi';
    }
}
