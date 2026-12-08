<?php

namespace App\Util;

/** URL slug of a project name: lowercase ASCII words joined by dashes. */
final class Slugger
{
    public static function slug(string $phrase): string
    {
        $str = strtolower($phrase);
        $str = preg_replace('/[^a-z0-9\s-]/', '', $str);
        $str = trim(preg_replace('/\s+/', ' ', $str));

        return preg_replace('/\s/', '-', $str);
    }
}
