<?php

namespace App\Controller\Admin;

use App\Http\Input;
use App\Http\Json;
use App\Service\ProjectTemplateService;
use App\Service\TemplateLibrary;
use Symfony\Component\HttpFoundation\File\UploadedFile;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpKernel\Attribute\AsController;
use Symfony\Component\HttpKernel\Exception\BadRequestHttpException;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;
use Symfony\Component\Routing\Attribute\Route;

/** The templates and examples of the New project dialog. */
#[AsController]
#[Route('/api/admin/templates')]
class TemplatesController
{
    private const ID = '[a-z0-9-]{1,60}';

    public function __construct(private readonly TemplateLibrary $library)
    {
    }

    #[Route('', methods: ['GET'])]
    public function list(): JsonResponse
    {
        return Json::response($this->library->list());
    }

    /** multipart/form-data: file (a project exported by the editor). Says what is in it and changes nothing. */
    #[Route('/inspect', methods: ['POST'])]
    public function inspect(Request $request): JsonResponse
    {
        return Json::response($this->library->inspect($this->zip($request)));
    }

    /**
     * multipart/form-data: file (a project exported by the editor) and options, JSON:
     * {id, name?, description?, order?, category?, dimension?, replace?, allowMissing?}.
     */
    #[Route('', methods: ['POST'])]
    public function import(Request $request): JsonResponse
    {
        $zip = $this->zip($request);
        $options = $request->request->get('options');
        $in = Input::decode(is_string($options) ? $options : '');
        $id = $in->string('id', true);
        $in->pattern('id', $id, '/^'.self::ID.'$/D', 'The id takes a-z, 0-9 and -, up to 60 characters.');
        $replace = $in->bool('replace', false);
        $allowMissing = $in->bool('allowMissing', false);
        $meta = $this->meta($in);

        try {
            $missing = $this->library->import($zip, $id, $meta, $replace, $allowMissing);
        } catch (\DomainException $e) {
            throw new BadRequestHttpException($e->getMessage(), $e);
        }

        return Json::response(['template' => $this->library->find($id), 'missing' => $missing], 201);
    }

    /** {name?, description?, order?, category?, dimension?, hidden?} */
    #[Route('/{templateId}', methods: ['PATCH'], requirements: ['templateId' => self::ID])]
    public function update(string $templateId, Request $request): JsonResponse
    {
        $this->existing($templateId);
        $in = Input::json($request);
        $hidden = $in->has('hidden') ? $in->bool('hidden', false) : null;
        $changes = $this->meta($in);
        if ($hidden !== null) {
            $changes['hidden'] = $hidden;
        }
        try {
            $this->library->update($templateId, $changes);
        } catch (\DomainException $e) {
            throw new BadRequestHttpException($e->getMessage(), $e);
        }

        return Json::response($this->library->find($templateId));
    }

    #[Route('/{templateId}', methods: ['DELETE'], requirements: ['templateId' => self::ID])]
    public function delete(string $templateId): JsonResponse
    {
        $this->existing($templateId);
        try {
            $this->library->delete($templateId);
        } catch (\DomainException $e) {
            throw new BadRequestHttpException($e->getMessage(), $e);
        }

        return Json::response(['status' => 'success']);
    }

    /** Checks the whole input, so it is the last thing read from it. */
    private function meta(Input $in): array
    {
        $meta = [
            'name' => $in->string('name'),
            'description' => $in->string('description'),
            'order' => $in->int('order'),
            'category' => $in->string('category'),
            'dimension' => $in->string('dimension'),
        ];
        $in->length('name', $meta['name'], 1, 100);
        $in->length('description', $meta['description'], 0, 500);
        $in->oneOf('category', $meta['category'], ProjectTemplateService::CATEGORIES);
        $in->oneOf('dimension', $meta['dimension'], ProjectTemplateService::DIMENSIONS);
        $in->validate();

        return array_filter($meta, static fn ($value) => $value !== null);
    }

    private function zip(Request $request): string
    {
        $file = $request->files->get('file');
        if (!$file instanceof UploadedFile) {
            throw new BadRequestHttpException('No file was uploaded, or it is larger than the server takes.');
        }
        if (!$file->isValid()) {
            throw new BadRequestHttpException($file->getErrorMessage());
        }

        return $file->getPathname();
    }

    private function existing(string $templateId): void
    {
        if ($this->library->find($templateId) === null) {
            throw new NotFoundHttpException('Template not found');
        }
    }
}
