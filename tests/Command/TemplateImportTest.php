<?php

namespace App\Tests\Command;

use App\Command\TemplateImportCommand;
use App\Service\Files;
use App\Service\ProjectTemplateImporter;
use App\Service\ProjectTemplateService;
use App\Service\ProjectTemplateWriter;
use App\Tests\Support\ApiTestCase;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\Console\Command\Command;
use Symfony\Component\Console\Tester\CommandTester;

/** A game exported by the editor, made an example of this server. */
class TemplateImportTest extends ApiTestCase
{
    /** A 1×1 JPEG. */
    private const JPEG = '/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=';

    private string $root;
    private string $zip;
    private ProjectTemplateService $templates;
    private CommandTester $command;

    protected function setUp(): void
    {
        parent::setUp();
        $this->root = sys_get_temp_dir().'/omega-templates-'.bin2hex(random_bytes(4));
        mkdir($this->root);
        $this->zip = $this->root.'.zip';
        $this->templates = new ProjectTemplateService(static::getContainer()->get(EntityManagerInterface::class), $this->root);
        $command = new Command('app:template:import');
        $command->setCode(new TemplateImportCommand(new ProjectTemplateImporter(new ProjectTemplateWriter($this->templates)), $this->templates));
        $this->command = new CommandTester($command);
    }

    protected function tearDown(): void
    {
        Files::removeTree($this->root);
        @unlink($this->zip);
        parent::tearDown();
    }

    public function testAnExportedGameBecomesAnExample(): void
    {
        $this->exportGame();

        $this->command->execute(['file' => $this->zip]);
        self::assertSame(Command::SUCCESS, $this->command->getStatusCode(), $this->command->getDisplay());

        $files = $this->root.'/space-race-2/Files';
        self::assertSame('{"albedo":"project://Textures/my%20wood.png"}', file_get_contents("$files/Scenes/Level.scene"));
        self::assertFileDoesNotExist("$files/Build/scripts.js");
        self::assertSame(base64_decode(self::JPEG), file_get_contents($this->root.'/space-race-2/preview.jpg'));
        self::assertSame(
            [['id' => 'space-race-2', 'name' => 'Space Race 2!', 'description' => 'Fast', 'order' => 0, 'category' => 'example', 'dimension' => '2d', 'preview' => true]],
            $this->templates->list(),
        );
    }

    public function testAnotherImportNeedsForceAndKeepsTheMeta(): void
    {
        $this->exportGame();
        $this->command->execute(['file' => $this->zip, 'template' => 'race', '--name' => 'Race', '--category' => 'template']);
        self::assertSame(Command::SUCCESS, $this->command->getStatusCode(), $this->command->getDisplay());

        $this->command->execute(['file' => $this->zip, 'template' => 'race']);
        self::assertSame(Command::FAILURE, $this->command->getStatusCode());

        $this->command->execute(['file' => $this->zip, 'template' => 'race', '--force' => true]);
        self::assertSame(Command::SUCCESS, $this->command->getStatusCode());
        self::assertSame(['Race', 'template'], [$this->templates->list()[0]['name'], $this->templates->list()[0]['category']]);
    }

    public function testMissingAssetsAreToldAndCanBeAllowed(): void
    {
        $gone = '00000000-0000-4000-8000-000000000000';
        $this->exportGame("asset://$gone");

        $this->command->execute(['file' => $this->zip]);
        self::assertSame(Command::FAILURE, $this->command->getStatusCode());
        self::assertStringContainsString($gone, $this->command->getDisplay());
        self::assertDirectoryDoesNotExist($this->root.'/space-race-2');

        $this->command->execute(['file' => $this->zip, '--allow-missing' => true]);
        self::assertSame(Command::SUCCESS, $this->command->getStatusCode());
        self::assertStringContainsString($gone, $this->command->getDisplay());
    }

    public function testOtherFilesAreRefused(): void
    {
        file_put_contents($this->zip, 'not a zip');
        $this->command->execute(['file' => $this->zip]);
        self::assertSame(Command::FAILURE, $this->command->getStatusCode());
        self::assertStringContainsString('not a zip', $this->command->getDisplay());
    }

    /** Exports a 2D game with a scene that uses a texture (or `$reference`), its picture and a bundle, to $this->zip. */
    private function exportGame(?string $reference = null): void
    {
        [$token] = $this->signUp();
        $pid = $this->createProject($token, ['name' => 'Space Race 2!', 'description' => 'Fast'])['id'];
        $texture = $this->upload($token, $pid, 'my wood.png', '1', 'Textures/')['id'];
        $scene = $this->upload($token, $pid, 'Level.scene', json_encode(['albedo' => $reference ?? "asset://$texture"]), 'Scenes/', 'scene', 'application/json')['id'];
        $this->upload($token, $pid, 'Other.scene', '{}', 'Scenes/', 'scene', 'application/json');
        $this->upload($token, $pid, 'Project.project', '{"data":{"dimension":"2d"}}', 'Settings/', 'project', 'application/json');
        $this->upload($token, $pid, 'scripts.js', 'compiled', 'Build/', 'code', 'application/javascript');
        $this->json('PATCH', "/api/projects/$pid", ['settings' => ['startScene' => $scene]], $token);
        $this->client->request('PUT', "/api/projects/$pid/assets/$scene/thumbnail", [], [], ['HTTP_AUTHORIZATION' => 'Bearer '.$token, 'CONTENT_TYPE' => 'image/jpeg'], base64_decode(self::JPEG));
        self::assertSame(200, $this->httpStatus());

        $this->client->request('GET', "/api/projects/$pid/export", [], [], ['HTTP_AUTHORIZATION' => 'Bearer '.$token]);
        self::assertSame(200, $this->httpStatus());
        file_put_contents($this->zip, $this->client->getInternalResponse()->getContent());
    }
}
