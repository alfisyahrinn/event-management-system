<?php

declare(strict_types=1);

namespace App\Http\Requests\Live;

use App\Enums\DrawMode;
use App\Enums\StageViewMode;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/** Small named stage commands: pick a prize, change the scene, switch mode, reveal a slot. One field each. */
final class StageCommandRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return match ($this->route()?->getActionMethod()) {
            'selectPrize' => ['prize_id' => ['required', 'integer', Rule::exists('prizes', 'id')]],
            'setViewMode' => [
                'view_mode' => ['required', Rule::enum(StageViewMode::class)],
                'label' => ['sometimes', 'nullable', 'string', 'max:255'],
            ],
            'setMode' => ['mode' => ['required', Rule::enum(DrawMode::class)]],
            'reveal' => ['slot_index' => ['required', 'integer', 'between:0,998']],
            default => [],
        };
    }
}
