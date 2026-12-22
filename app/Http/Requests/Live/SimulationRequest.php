<?php

declare(strict_types=1);

namespace App\Http\Requests\Live;

use Illuminate\Foundation\Http\FormRequest;

final class SimulationRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        // The service keeps the real limits (50-1000); this only rejects nonsense.
        return ['count' => ['required', 'integer', 'between:1,100000']];
    }
}
