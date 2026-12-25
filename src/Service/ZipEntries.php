<?php

namespace App\Service;

use Symfony\Component\HttpKernel\Exception\BadRequestHttpException;

/** Reads the files of a zip someone sent, counting the bytes that really come out of it. */
final class ZipEntries
{
    public const MAX_SINGLE_FILE_BYTES = 50 * 1024 * 1024; // 50 MiB
    public const MAX_TEXT_REWRITE_BYTES = 10 * 1024 * 1024; // 10 MiB

    /** The zip at $path, open for reading. */
    public static function open(string $path): \ZipArchive
    {
        $zip = new \ZipArchive();
        if ($zip->open($path, \ZipArchive::RDONLY) !== true) {
            throw new BadRequestHttpException('The file is not a zip.');
        }

        return $zip;
    }

    /** What the zip says its files take, uncompressed. */
    public static function declaredSize(\ZipArchive $zip): int
    {
        $total = 0;
        for ($i = 0; $i < $zip->numFiles; ++$i) {
            $total += (int) ($zip->statIndex($i)['size'] ?? 0);
        }

        return $total;
    }

    /** Reads a zip entry into memory up to $maxBytes using streaming to defeat zip bombs. */
    public static function read(\ZipArchive $zip, string $entryName, int $maxBytes): ?string
    {
        $stream = $zip->getStream($entryName);
        if ($stream === false) {
            return null;
        }
        try {
            $buffer = '';
            $total = 0;
            while (!feof($stream)) {
                $chunk = fread($stream, 65536);
                if ($chunk === false) {
                    throw new BadRequestHttpException("Failed to read '$entryName' from zip.");
                }
                $total += strlen($chunk);
                if ($total > $maxBytes) {
                    throw new BadRequestHttpException("Zip entry '$entryName' exceeds the maximum allowed size.");
                }
                $buffer .= $chunk;
            }

            return $buffer;
        } finally {
            fclose($stream);
        }
    }

    /**
     * Streams a zip entry to $target while enforcing per-file and total uncompressed byte limits.
     *
     * @return array{size: int, sha256: string}|null
     */
    public static function extract(
        \ZipArchive $zip,
        string $entryName,
        string $target,
        ?callable $rewriteText,
        int &$remainingTotal,
    ): ?array {
        $stream = $zip->getStream($entryName);
        if ($stream === false) {
            return null;
        }

        Files::ensureDir(dirname($target));
        $stat = $zip->statName($entryName);
        $canRewriteInMemory = $rewriteText !== null && is_array($stat) && ((int) ($stat['size'] ?? 0)) <= self::MAX_TEXT_REWRITE_BYTES;

        try {
            if ($canRewriteInMemory) {
                $buffer = '';
                $size = 0;
                $limit = min(self::MAX_TEXT_REWRITE_BYTES, self::MAX_SINGLE_FILE_BYTES, $remainingTotal);
                while (!feof($stream)) {
                    $chunk = fread($stream, 65536);
                    if ($chunk === false) {
                        throw new BadRequestHttpException("Failed to read '$entryName' from zip.");
                    }
                    $size += strlen($chunk);
                    if ($size > $limit) {
                        throw new BadRequestHttpException('The zip is too large to import.');
                    }
                    $buffer .= $chunk;
                }
                $remainingTotal -= $size;
                $rewritten = $rewriteText($buffer);
                if (file_put_contents($target, $rewritten) === false) {
                    throw new \RuntimeException("Could not write '$target'.");
                }

                return ['size' => strlen($rewritten), 'sha256' => hash('sha256', $rewritten)];
            }

            $out = fopen($target, 'wb');
            if ($out === false) {
                throw new \RuntimeException("Could not write '$target'.");
            }
            $hasher = hash_init('sha256');
            $size = 0;
            try {
                while (!feof($stream)) {
                    $chunk = fread($stream, 65536);
                    if ($chunk === false) {
                        throw new BadRequestHttpException("Failed to read '$entryName' from zip.");
                    }
                    $len = strlen($chunk);
                    if ($len === 0) {
                        continue;
                    }
                    $size += $len;
                    if ($size > self::MAX_SINGLE_FILE_BYTES || $size > $remainingTotal) {
                        throw new BadRequestHttpException('The zip is too large to import.');
                    }
                    if (fwrite($out, $chunk) === false) {
                        throw new \RuntimeException("Could not write '$target'.");
                    }
                    hash_update($hasher, $chunk);
                }
            } finally {
                fclose($out);
            }
            $remainingTotal -= $size;

            return ['size' => $size, 'sha256' => hash_final($hasher)];
        } finally {
            fclose($stream);
        }
    }
}
