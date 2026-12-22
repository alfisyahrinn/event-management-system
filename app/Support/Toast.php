<?php

declare(strict_types=1);

namespace App\Support;

/** Message shown to the user as a toast; same shape as the frontend `notify(title, message, tone)`. */
final class Toast
{
    /** @return array{tone: string, title: string, message: ?string} */
    public static function success(string $title, ?string $message = null): array
    {
        return self::make('success', $title, $message);
    }

    /** @return array{tone: string, title: string, message: ?string} */
    public static function error(string $title, ?string $message = null): array
    {
        return self::make('error', $title, $message);
    }

    /** @return array{tone: string, title: string, message: ?string} */
    public static function warning(string $title, ?string $message = null): array
    {
        return self::make('warning', $title, $message);
    }

    /** @return array{tone: string, title: string, message: ?string} */
    public static function info(string $title, ?string $message = null): array
    {
        return self::make('info', $title, $message);
    }

    /** @return array{tone: string, title: string, message: ?string} */
    private static function make(string $tone, string $title, ?string $message): array
    {
        return ['tone' => $tone, 'title' => $title, 'message' => $message];
    }
}
