<?php

namespace App\Http;

use Symfony\Component\HttpFoundation\File\UploadedFile;
use Symfony\Component\HttpFoundation\Request;

/**
 * PHP only parses multipart bodies of POST requests. The editor sends
 * PUT .../raw as multipart/form-data, so for other methods the body is streamed
 * to a temporary file here to avoid duplicating large payloads in memory.
 */
final class MultipartFiles
{
    public static function file(Request $request, string $field): ?UploadedFile
    {
        $file = $request->files->get($field);
        if ($file instanceof UploadedFile || $request->isMethod('POST')) {
            return $file instanceof UploadedFile ? $file : null;
        }

        $contentType = (string) $request->headers->get('Content-Type', '');
        if (!preg_match('/boundary=(?:"([^"]+)"|([^;]+))/i', $contentType, $m)) {
            return null;
        }
        $boundary = $m[1] !== '' ? $m[1] : trim($m[2]);

        $stream = $request->getContent(true);
        if (!is_resource($stream)) {
            return null;
        }

        return self::parseStream($stream, $boundary, $field);
    }

    /** @param resource $stream */
    private static function parseStream($stream, string $boundary, string $field): ?UploadedFile
    {
        $rawTmp = tempnam(sys_get_temp_dir(), 'omega-put-raw-');
        if ($rawTmp === false) {
            return null;
        }
        $rawOut = fopen($rawTmp, 'wb');
        if ($rawOut === false) {
            @unlink($rawTmp);

            return null;
        }
        try {
            stream_copy_to_stream($stream, $rawOut);
        } finally {
            fclose($rawOut);
        }

        try {
            return self::extractFieldFromFile($rawTmp, $boundary, $field);
        } finally {
            @unlink($rawTmp);
        }
    }

    private static function extractFieldFromFile(string $rawPath, string $boundary, string $field): ?UploadedFile
    {
        $delimiter = '--'.$boundary;
        $delimiterLen = strlen($delimiter);
        $handle = fopen($rawPath, 'rb');
        if ($handle === false) {
            return null;
        }

        try {
            $pos = self::findInFile($handle, $delimiter, 0);
            while ($pos !== null) {
                $partStart = $pos + $delimiterLen;
                fseek($handle, $partStart);
                $peek = (string) fread($handle, 2);
                if ($peek === '--' || $peek === '') {
                    return null;
                }
                if ($peek === "\r\n") {
                    $partStart += 2;
                } elseif (str_starts_with($peek, "\n")) {
                    $partStart += 1;
                }

                $nextPos = self::findInFile($handle, $delimiter, $partStart);
                if ($nextPos === null) {
                    return null;
                }

                // Read up to 16 KB for part headers.
                fseek($handle, $partStart);
                $headerChunk = (string) fread($handle, min(16384, $nextPos - $partStart));
                $split = strpos($headerChunk, "\r\n\r\n");
                if ($split === false) {
                    $pos = $nextPos;
                    continue;
                }

                $headers = substr($headerChunk, 0, $split);
                if (preg_match('/^content-disposition:.*?\bname="([^"]*)"/im', $headers, $name)
                    && $name[1] === $field
                    && preg_match('/\bfilename="([^"]*)"/i', $headers, $filename)) {
                    $mime = preg_match('/^content-type:\s*([^\r\n]+)/im', $headers, $type) ? trim($type[1]) : null;
                    $contentStart = $partStart + $split + 4;
                    $contentEnd = $nextPos;
                    if ($contentEnd - $contentStart >= 2) {
                        fseek($handle, $contentEnd - 2);
                        if (fread($handle, 2) === "\r\n") {
                            $contentEnd -= 2;
                        }
                    }

                    $tmp = tempnam(sys_get_temp_dir(), 'omega-put-');
                    if ($tmp === false) {
                        return null;
                    }
                    $out = fopen($tmp, 'wb');
                    if ($out === false) {
                        @unlink($tmp);

                        return null;
                    }
                    try {
                        fseek($handle, $contentStart);
                        $remaining = max(0, $contentEnd - $contentStart);
                        while ($remaining > 0) {
                            $chunk = fread($handle, min(65536, $remaining));
                            if ($chunk === false || $chunk === '') {
                                break;
                            }
                            fwrite($out, $chunk);
                            $remaining -= strlen($chunk);
                        }
                    } finally {
                        fclose($out);
                    }
                    register_shutdown_function(static fn () => is_file($tmp) && @unlink($tmp));

                    return new UploadedFile($tmp, basename($filename[1]), $mime, UPLOAD_ERR_OK, true);
                }

                $pos = $nextPos;
            }
        } finally {
            fclose($handle);
        }

        return null;
    }

    /** @param resource $handle */
    private static function findInFile($handle, string $needle, int $offset): ?int
    {
        $needleLen = strlen($needle);
        $chunkSize = 65536;
        fseek($handle, $offset);
        $overlap = '';
        $filePos = $offset;

        while (!feof($handle)) {
            $chunk = fread($handle, $chunkSize);
            if ($chunk === false || $chunk === '') {
                break;
            }
            $window = $overlap.$chunk;
            $found = strpos($window, $needle);
            if ($found !== false) {
                return $filePos - strlen($overlap) + $found;
            }
            $filePos += strlen($chunk);
            $overlap = $needleLen > 1 ? substr($window, -($needleLen - 1)) : '';
        }

        return null;
    }
}
