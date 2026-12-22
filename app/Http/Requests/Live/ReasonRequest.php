<?php

declare(strict_types=1);

namespace App\Http\Requests\Live;

use Illuminate\Foundation\Http\FormRequest;

/** A written reason is required for every action that removes or undoes something (drop a winner, reset the draw). */
final class ReasonRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return ['reason' => ['required', 'string', 'max:500']];
    }

    /** @return array<string, string> */
    public function messages(): array
    {
        return ['reason.required' => 'Alasan wajib diisi.'];
    }
}
