<?php

declare(strict_types=1);

namespace App\Http\Requests;

use App\Enums\EventStatus;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

final class StoreEventRequest extends FormRequest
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
            'subtitle' => ['nullable', 'string', 'max:255'],
            'lucky_draw_title' => ['required', 'string', 'max:100'],
            'description' => ['nullable', 'string', 'max:2000'],
            'date' => ['required', 'date'],
            'start_time' => ['required', 'date_format:H:i'],
            'end_time' => ['required', 'date_format:H:i'],
            'location' => ['nullable', 'string', 'max:255'],
            'year' => ['required', 'integer', 'between:2000,2100'],
            'status' => ['required', Rule::enum(EventStatus::class)],
        ];
    }

    /** @return array<string, mixed> */
    public function payload(): array
    {
        return [...$this->validated(), 'subtitle' => $this->validated('subtitle') ?? '', 'location' => $this->validated('location') ?? ''];
    }
}
