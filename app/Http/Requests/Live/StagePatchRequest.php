<?php

declare(strict_types=1);

namespace App\Http\Requests\Live;

use App\Enums\DrawPhase;
use App\Enums\StageViewMode;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/** A partial change to what the big screen shows. Keys are the snake_case form of the frontend StageState fields. */
final class StagePatchRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'view_mode' => ['sometimes', Rule::enum(StageViewMode::class)],
            'active_prize_id' => ['sometimes', 'nullable', 'integer', Rule::exists('prizes', 'id')],
            'phase' => ['sometimes', Rule::enum(DrawPhase::class)],
            'active_slot_index' => ['sometimes', 'nullable', 'integer', 'between:0,998'],
            'revealed_slot_indices' => ['sometimes', 'array', 'max:999'],
            'revealed_slot_indices.*' => ['integer', 'between:0,998'],
            'pending_winner_result_id' => ['sometimes', 'nullable', 'integer'],
            'stop_duration_ms' => ['sometimes', 'nullable', 'integer', 'between:0,120000'],
            'countdown_value' => ['sometimes', 'nullable', 'integer', 'between:0,99'],
            'auto_running' => ['sometimes', 'boolean'],
            'paused' => ['sometimes', 'boolean'],
            'blank_screen' => ['sometimes', 'boolean'],
            'audio_unlocked' => ['sometimes', 'boolean'],
            'label' => ['sometimes', 'nullable', 'string', 'max:255'],
        ];
    }

    /**
     * The validated changes as stage_states columns.
     *
     * @return array<string, mixed>
     */
    public function columns(): array
    {
        $data = collect($this->validated())->except('label');

        return $data->mapWithKeys(fn ($value, string $key): array => match ($key) {
            'revealed_slot_indices' => ['revealed_slots' => array_values($value)],
            'pending_winner_result_id' => ['pending_result_id' => $value],
            default => [$key => $value],
        })->all();
    }

    public function label(): ?string
    {
        return $this->validated('label');
    }
}
