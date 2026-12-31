<?php

namespace App\Http;

use App\Entity\Project;
use Symfony\Component\HttpFoundation\BinaryFileResponse;
use Symfony\Component\HttpFoundation\File\UploadedFile;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\ResponseHeaderBag;
use Symfony\Component\HttpKernel\Exception\BadRequestHttpException;

/** An exported project on its way in or out. */
final class ProjectZip
{
    public const MAX_NAME_LENGTH = 100;

    public static function filename(Project $project): string
    {
        return $project->getSlug().'.omega.zip';
    }

    /** Sends the temporary file `$zipPath`, and deletes it. */
    public static function download(Project $project, string $zipPath): BinaryFileResponse
    {
        $response = new BinaryFileResponse($zipPath, 200, ['Content-Type' => 'application/zip'], false);
        $response->setContentDisposition(ResponseHeaderBag::DISPOSITION_ATTACHMENT, self::filename($project), 'project.omega.zip');
        $response->deleteFileAfterSend(true);

        return $response;
    }

    /** The path of the zip in a multipart/form-data request (field "file"). */
    public static function uploaded(Request $request): string
    {
        $file = $request->files->get('file');
        if (!$file instanceof UploadedFile || !$file->isValid()) {
            throw new BadRequestHttpException('No file was uploaded.');
        }

        return $file->getPathname();
    }

    /** The name for an imported project; null keeps the one in the zip. */
    public static function name(mixed $name): ?string
    {
        if (!is_string($name)) {
            return null;
        }
        if (trim($name) === '' || mb_strlen($name) > self::MAX_NAME_LENGTH) {
            throw new BadRequestHttpException('Name must be 1 to '.self::MAX_NAME_LENGTH.' characters.');
        }

        return trim($name);
    }
}
