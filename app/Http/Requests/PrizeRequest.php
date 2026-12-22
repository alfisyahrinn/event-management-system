<?php

declare(strict_types=1);

namespace App\Http\Requests;

use App\Enums\AnimationPreset;
use App\Enums\BoxStyle;
use App\Enums\CardTheme;
use App\Enums\DrawStyle;
use App\Enums\PrizeIcon;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/** Used for both creating and updating a prize; on update every field is optional. */
final class PrizeRequest extends FormRequest
{
    // Only built-in photos or files this app stored itself, never an arbitrary URL.
    private const IMAGE_PATH = ['nullable', 'string', 'max:1024', 'regex:#^/(images|storage/prizes)/(?!.*\.\.)[A-Za-z0-9._\-/]+$#'];

    public function authorize(): bool
    {
        return true;
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        $required = $this->isMethod('POST') ? 'required' : 'sometimes';

        return [
            'tier_name' => [$required, 'string', 'max:100'],
            'product_name' => [$required, 'string', 'max:150'],
            'description' => ['sometimes', 'nullable', 'string', 'max:1000'],
            'quota' => [$required, 'integer', 'between:1,999'],
            'image' => ['sometimes', 'nullable', 'file', 'mimes:jpg,jpeg,png,webp', 'max:1536'],
            'image_url' => ['sometimes', ...self::IMAGE_PATH],
            'list_image_url' => ['sometimes', ...self::IMAGE_PATH],
            'svg_key' => ['sometimes', 'nullable', Rule::enum(PrizeIcon::class)],
            'card_theme' => ['sometimes', Rule::enum(CardTheme::class)],
            'animation_preset' => ['sometimes', Rule::enum(AnimationPreset::class)],
            'draw_style' => ['sometimes', Rule::enum(DrawStyle::class)],
            'box_style' => ['sometimes', 'nullable', Rule::enum(BoxStyle::class)],
            'is_grand_prize' => ['sometimes', 'boolean'],
            'is_active' => ['sometimes', 'boolean'],
        ];
    }

    /** @return array<string, string> */
    public function messages(): array
    {
        return [
            'tier_name.required' => 'Nama tingkatan dan nama hadiah wajib diisi.',
            'product_name.required' => 'Nama tingkatan dan nama hadiah wajib diisi.',
            'quota.between' => 'Kuota minimal 1 pemenang.',
            'image.max' => 'Ukuran gambar maksimal 1,5 MB.',
        ];
    }

    /**
     * Data for the model; the uploaded file is handled separately.
     *
     * @return array<string, mixed>
     */
    public function payload(): array
    {
        return collect($this->validated())->except('image')->all();
    }
}
