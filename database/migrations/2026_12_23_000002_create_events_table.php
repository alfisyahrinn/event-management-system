<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('events', function (Blueprint $table): void {
            $table->id();
            $table->string('name');
            $table->string('subtitle')->default('');
            $table->string('lucky_draw_title', 100)->default('LUCKY DRAW');
            $table->text('description')->nullable();
            $table->date('date');
            $table->string('start_time', 5)->default('08:00');
            $table->string('end_time', 5)->default('17:00');
            $table->string('location')->default('');
            $table->unsignedSmallInteger('year');
            $table->string('status', 20)->default('DRAFT');
            $table->boolean('is_active')->default(false);
            $table->boolean('config_locked')->default(false);
            $table->json('settings');
            // Generated: 1 for the active event, NULL otherwise. The unique index allows only one active event.
            $table->unsignedTinyInteger('active_marker')->nullable()->virtualAs('IF(is_active = 1, 1, NULL)')->unique();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('events');
    }
};
