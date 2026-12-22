<?php

declare(strict_types=1);

namespace App\Http\Requests\Live;

use App\Enums\PrizeClaimStatus;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

final class ClaimRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'claim_status' => ['required', Rule::enum(PrizeClaimStatus::class)],
            'claim_note' => ['sometimes', 'nullable', 'string', 'max:500'],
        ];
    }
}
