<?php

declare(strict_types=1);

namespace App\Exceptions;

use Illuminate\Validation\ValidationException;

/**
 * A business rule was broken (duplicate badge, quota full, ...). Being a ValidationException it becomes a
 * 422 for JSON clients and a validation error for Inertia forms, so the frontend shows it as a toast/field error.
 */
final class BusinessRuleException extends ValidationException
{
    public static function because(string $message, string $field = 'form'): self
    {
        /** @var self $exception */
        $exception = self::withMessages([$field => $message]);

        return $exception;
    }
}
