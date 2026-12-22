<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('stage_states', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('event_id')->unique()->constrained()->cascadeOnDelete();
            $table->string('mode', 12)->default('OFFICIAL');
            $table->string('view_mode', 16)->default('CARDS_READY');
            $table->foreignId('active_prize_id')->nullable()->constrained('prizes')->nullOnDelete();
            $table->string('phase', 16)->default('IDLE');
            $table->unsignedSmallInteger('active_slot_index')->nullable();
            $table->json('revealed_slots');
            $table->unsignedBigInteger('pending_result_id')->nullable();
            $table->unsignedInteger('stop_duration_ms')->nullable();
            $table->unsignedTinyInteger('countdown_value')->nullable();
            $table->boolean('auto_running')->default(false);
            $table->boolean('paused')->default(false);
            $table->boolean('blank_screen')->default(false);
            $table->boolean('audio_unlocked')->default(false);
            // Increases on every change; screens use it to know whether anything is new.
            $table->unsignedBigInteger('sequence')->default(1);
            $table->string('last_command_id', 40)->default('');
            $table->string('last_command_label')->default('');
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('stage_states');
    }
};
