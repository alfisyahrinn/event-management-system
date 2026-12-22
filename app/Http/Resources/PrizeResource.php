<?php

declare(strict_types=1);

namespace App\Http\Resources;

use App\Models\Prize;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin Prize */
final class PrizeResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'id' => (string) $this->id,
            'eventId' => (string) $this->event_id,
            'tierName' => $this->tier_name,
            'productName' => $this->product_name,
            'description' => (string) $this->description,
            'quota' => $this->quota,
            'imageUrl' => $this->image_url,
            'listImageUrl' => $this->list_image_url,
            'svgKey' => $this->svg_key?->value,
            'order' => $this->sort_order,
            'cardTheme' => $this->card_theme->value,
            'animationPreset' => $this->animation_preset->value,
            'drawStyle' => $this->draw_style->value,
            'boxStyle' => $this->box_style?->value,
            'isGrandPrize' => $this->is_grand_prize,
            'active' => $this->is_active,
            'status' => $this->status->value,
        ];
    }
}
