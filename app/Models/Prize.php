<?php

declare(strict_types=1);

namespace App\Models;

use App\Enums\AnimationPreset;
use App\Enums\BoxStyle;
use App\Enums\CardTheme;
use App\Enums\DrawStyle;
use App\Enums\PrizeIcon;
use App\Enums\PrizeStatus;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Prize extends Model
{
    use HasFactory;

    /** @var list<string> */
    protected $fillable = [
        'event_id', 'tier_name', 'product_name', 'description', 'quota', 'image_url', 'list_image_url',
        'svg_key', 'sort_order', 'card_theme', 'animation_preset', 'draw_style', 'box_style',
        'is_grand_prize', 'is_active', 'status',
    ];

    /** @return array<string, string> */
    protected function casts(): array
    {
        return [
            'quota' => 'integer',
            'sort_order' => 'integer',
            'svg_key' => PrizeIcon::class,
            'card_theme' => CardTheme::class,
            'animation_preset' => AnimationPreset::class,
            'draw_style' => DrawStyle::class,
            'box_style' => BoxStyle::class,
            'is_grand_prize' => 'boolean',
            'is_active' => 'boolean',
            'status' => PrizeStatus::class,
        ];
    }

    /** @return BelongsTo<Event, $this> */
    public function event(): BelongsTo
    {
        return $this->belongsTo(Event::class);
    }

    /** @return HasMany<DrawResult, $this> */
    public function drawResults(): HasMany
    {
        return $this->hasMany(DrawResult::class);
    }
}
