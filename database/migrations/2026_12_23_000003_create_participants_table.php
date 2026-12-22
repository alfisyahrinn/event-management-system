<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('participants', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('event_id')->constrained()->cascadeOnDelete();
            // Simulation (rehearsal) participants live in the same table, separated by this flag.
            $table->boolean('is_simulation')->default(false);
            $table->unsignedInteger('no');
            $table->string('name');
            // Strings on purpose: badge and card numbers keep their leading zeros.
            $table->string('badge', 32);
            $table->string('unit_kerja', 120);
            $table->string('card_number', 32)->nullable();
            $table->string('category', 8);
            $table->boolean('is_active')->default(true);
            $table->timestamp('attended_at')->nullable();
            $table->timestamps();

            $table->unique(['event_id', 'is_simulation', 'badge']);
            $table->unique(['event_id', 'is_simulation', 'card_number']);
            $table->index(['event_id', 'is_simulation', 'is_active', 'attended_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('participants');
    }
};
