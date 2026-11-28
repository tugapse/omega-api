<?php

namespace App\Http;

use Symfony\Component\HttpFoundation\File\UploadedFile;
use Symfony\Component\HttpFoundation\Request;

/**
 * PHP only parses multipart bodies of POST requests. The editor sends
 * PUT .../raw as multipart/form-data, so for other methods the body is parsed
 * here.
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

        return self::parse($request->getContent(), $m[1] !== '' ? $m[1] : trim($m[2]), $field);
    }

    private static function parse(string $body, string $boundary, string $field): ?UploadedFile
    {
        $delimiter = '--'.$boundary;
        foreach (explode($delimiter, $body) as $part) {
            if ($part === '' || str_starts_with($part, '--')) {
                continue;
            }
            $part = preg_replace('/^\r?\n/', '', $part, 1);
            $split = strpos($part, "\r\n\r\n");
            if ($split === false) {
                continue;
            }
            $headers = substr($part, 0, $split);
            // The part ends with the CRLF that precedes the next delimiter.
            $content = substr($part, $split + 4);
            if (str_ends_with($content, "\r\n")) {
                $content = substr($content, 0, -2);
            }

            if (!preg_match('/^content-disposition:.*?\bname="([^"]*)"/im', $headers, $name) || $name[1] !== $field) {
                continue;
            }
            if (!preg_match('/\bfilename="([^"]*)"/i', $headers, $filename)) {
                continue;
            }
            $mime = preg_match('/^content-type:\s*([^\r\n]+)/im', $headers, $type) ? trim($type[1]) : null;

            $tmp = tempnam(sys_get_temp_dir(), 'omega-put-');
            file_put_contents($tmp, $content);
            register_shutdown_function(static fn () => is_file($tmp) && @unlink($tmp));

            // test: true because the file did not come through PHP's own upload handling.
            return new UploadedFile($tmp, basename($filename[1]), $mime, UPLOAD_ERR_OK, true);
        }

        return null;
    }
}
