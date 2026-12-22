<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('prizes', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('event_id')->constrained()->cascadeOnDelete();
            $table->string('tier_name', 100);
            $table->string('product_name', 150);
            $table->text('description')->nullable();
            $table->unsignedSmallInteger('quota');
            $table->string('image_url', 1024)->nullable();
            $table->string('list_image_url', 1024)->nullable();
            $table->string('svg_key', 20)->nullable();
            $table->unsignedInteger('sort_order');
            $table->string('card_theme', 20)->default('ROYAL_BLUE');
            $table->string('animation_preset', 20)->default('CINEMATIC');
            $table->string('draw_style', 10)->default('REEL');
            $table->string('box_style', 12)->nullable();
            $table->boolean('is_grand_prize')->default(false);
            $table->boolean('is_active')->default(true);
            $table->string('status', 24)->default('BELUM_DIMULAI');
            $table->timestamps();

            $table->index(['event_id', 'sort_order']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('prizes');
    }
};
