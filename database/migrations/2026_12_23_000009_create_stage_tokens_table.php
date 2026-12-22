<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('stage_tokens', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('event_id')->constrained()->cascadeOnDelete();
            $table->string('label');
            // Only the SHA-256 hash is stored; the plain token is shown once, when it is created.
            $table->string('token_hash', 64)->unique();
            $table->string('pairing_code', 8);
            $table->timestamp('expires_at');
            $table->timestamp('revoked_at')->nullable();
            $table->timestamp('last_seen_at')->nullable();
            $table->timestamps();
        });

        Schema::create('stage_heartbeats', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('event_id')->constrained()->cascadeOnDelete();
            $table->string('tab_id', 64)->unique();
            $table->string('label', 100);
            $table->timestamp('last_seen_at');

            $table->index(['event_id', 'last_seen_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('stage_heartbeats');
        Schema::dropIfExists('stage_tokens');
    }
};
