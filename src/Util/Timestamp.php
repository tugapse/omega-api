<?php

namespace App\Util;

/**
 * Timestamps are stored as strings in .NET's round-trip ("o") format, UTC,
 * e.g. 2026-11-20T19:59:07.5655870Z.
 */
final class Timestamp
{
    public static function now(): string
    {
        $now = new \DateTimeImmutable('now', new \DateTimeZone('UTC'));

        // PHP has microseconds (6 digits); .NET writes ticks (7 digits).
        return $now->format('Y-m-d\TH:i:s.u').'0Z';
    }

    /** A Unix time (a file's mtime) in the same format. */
    public static function fromUnix(int $time): string
    {
        return (new \DateTimeImmutable('@'.$time))->setTimezone(new \DateTimeZone('UTC'))->format('Y-m-d\TH:i:s.u').'0Z';
    }

    /** Current UTC timestamp shifted forward by the given number of seconds. */
    public static function afterSeconds(int $seconds): string
    {
        $dt = (new \DateTimeImmutable('now', new \DateTimeZone('UTC')))->modify(sprintf('%+d seconds', $seconds));

        return $dt->format('Y-m-d\TH:i:s.u').'0Z';
    }
}
