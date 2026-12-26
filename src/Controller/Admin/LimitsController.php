<?php

namespace App\Controller\Admin;

use App\Http\Input;
use App\Http\Json;
use App\Service\Limits;
use Symfony\Component\HttpFoundation\File\UploadedFile;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpKernel\Attribute\AsController;
use Symfony\Component\Routing\Attribute\Route;

/** What each account may use. */
#[AsController]
#[Route('/api/admin/limits')]
class LimitsController
{
    /** Above any real use, and exact in a float. */
    private const MAX = 1_000_000_000_000_000;
    private const MAX_PROJECTS = 1_000_000;

    public function __construct(private readonly Limits $limits)
    {
    }

    #[Route('', methods: ['GET'])]
    public function get(): JsonResponse
    {
        // PHP refuses a larger upload before the API sees it.
        return Json::response(['limits' => $this->limits->describe(), 'uploadLimitBytes' => UploadedFile::getMaxFilesize()]);
    }

    /** All of them: one that is null or missing goes back to the server's value. */
    #[Route('', methods: ['PUT'])]
    public function put(Request $request): JsonResponse
    {
        $in = Input::json($request);
        $values = [];
        foreach (Limits::names() as $name) {
            $value = $in->raw($name);
            $max = $name === Limits::MAX_PROJECTS_PER_USER ? self::MAX_PROJECTS : self::MAX;
            // Where PHP is 32-bit, a large whole number arrives as a float.
            if ($value !== null && (!is_int($value) && !is_float($value) || floor($value) != $value || $value < 1 || $value > $max)) {
                $in->error($name, "The $name field must be a whole number from 1 to ".number_format($max, 0, '', '').'.');
            }
            $values[$name] = $value;
        }
        $in->validate();
        foreach ($values as $name => $value) {
            $this->limits->set($name, $value);
        }

        return $this->get();
    }
}
