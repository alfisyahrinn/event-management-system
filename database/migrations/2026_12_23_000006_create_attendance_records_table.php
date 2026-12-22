<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('attendance_records', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('event_id')->constrained()->cascadeOnDelete();
            // unique: a participant can check in only once, even if two desks scan at the same moment.
            $table->foreignId('participant_id')->unique()->constrained()->cascadeOnDelete();
            $table->timestamp('checked_in_at');
            $table->string('desk_name', 100);
            $table->string('operator_name');
            $table->boolean('hat_eligible')->default(false);
            $table->timestamp('hat_distributed_at')->nullable();
            $table->timestamps();

            $table->index(['event_id', 'checked_in_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('attendance_records');
    }
};
