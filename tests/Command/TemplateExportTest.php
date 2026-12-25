<?php

namespace App\Tests\Command;

use App\Command\TemplateExportCommand;
use App\Entity\User;
use App\Repository\ProjectRepository;
use App\Service\AssetService;
use App\Service\Files;
use App\Service\ProjectTemplateExporter;
use App\Service\ProjectTemplateService;
use App\Service\ProjectTemplateWriter;
use App\Service\ThumbnailService;
use App\Service\ProjectService;
use App\Service\StoragePaths;
use App\Tests\Support\ApiTestCase;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\Console\Command\Command;
use Symfony\Component\Console\Tester\CommandTester;

/** A project written as a template, and a new project made from it. */
class TemplateExportTest extends ApiTestCase
{
    private string $root;
    private ProjectTemplateService $templates;
    private CommandTester $command;

    protected function setUp(): void
    {
        parent::setUp();
        $this->root = sys_get_temp_dir().'/omega-templates-'.bin2hex(random_bytes(4));
        mkdir($this->root);
        $container = static::getContainer();
        $this->templates = new ProjectTemplateService($container->get(EntityManagerInterface::class), $this->root);
        $exporter = new ProjectTemplateExporter($container->get(AssetService::class), $container->get(ThumbnailService::class), new ProjectTemplateWriter($this->templates));
        $command = new Command('app:template:export');
        $command->setCode(new TemplateExportCommand($container->get(ProjectRepository::class), $exporter, $this->templates));
        $this->command = new CommandTester($command);
    }

    protected function tearDown(): void
    {
        Files::removeTree($this->root);
        parent::tearDown();
    }

    public function testAProjectComesBackFromItsTemplate(): void
    {
        [$token, $user, $project, $scene, $model] = $this->game();

        $this->command->execute(['project' => $project['id'], 'template' => 'my-game', '--category' => 'example', '--order' => '10']);
        self::assertSame(Command::SUCCESS, $this->command->getStatusCode(), $this->command->getDisplay());

        $files = $this->root.'/my-game/Files';
        self::assertFileDoesNotExist("$files/Build/scripts.js");
        self::assertSame(
            '{"mesh":"project://Models/Big%20pin%20%281%29.dae#mesh/0","next":"project://Scenes/Level%201.scene"}',
            file_get_contents("$files/Scenes/Level 1.scene"),
        );
        self::assertSame('const PIN = `project://Models/Big%20pin%20%281%29.dae`;', file_get_contents("$files/Scripts/pin.ts"));
        self::assertSame(
            ['name' => 'My Game', 'order' => 10, 'category' => 'example', 'startScene' => 'Scenes/Level 1.scene'],
            json_decode(file_get_contents($this->root.'/my-game/template.json'), true),
        );
        self::assertSame('example', $this->templates->list()[0]['category']);

        $copy = $this->seed($user, 'my-game');
        $assets = array_column($this->json('GET', "/api/projects/{$copy['id']}/assets", null, $token)['assets'], 'id', 'virtualPath');
        self::assertCount(3, $assets);
        self::assertNotContains($scene, $assets);
        self::assertSame($assets['Scenes/Level 1.scene'], $copy['startScene']);
        $dir = $this->projectDir($user, $copy);
        self::assertSame(
            '{"mesh":"asset://'.$assets['Models/Big pin (1).dae'].'#mesh/0","next":"asset://'.$assets['Scenes/Level 1.scene'].'"}',
            file_get_contents("$dir/Scenes/Level 1.scene"),
        );
        self::assertSame('const PIN = `asset://'.$assets['Models/Big pin (1).dae'].'`;', file_get_contents("$dir/Scripts/pin.ts"));
    }

    public function testReplacingKeepsTheTestsAndTheMeta(): void
    {
        [$token, , $project] = $this->game();
        $this->command->execute(['project' => $project['id'], 'template' => 'my-game', '--name' => 'Pins']);
        mkdir($this->root.'/my-game/tests');
        touch($this->root.'/my-game/tests/pin.test.ts');
        touch($this->root.'/my-game/Files/Scripts/old.ts');

        $this->command->execute(['project' => $project['id'], 'template' => 'my-game']);
        self::assertSame(Command::FAILURE, $this->command->getStatusCode());

        $this->command->execute(['project' => $project['id'], 'template' => 'my-game', '--force' => true]);
        self::assertSame(Command::SUCCESS, $this->command->getStatusCode());
        self::assertFileExists($this->root.'/my-game/tests/pin.test.ts');
        self::assertFileDoesNotExist($this->root.'/my-game/Files/Scripts/old.ts');
        self::assertSame('Pins', $this->templates->list()[0]['name']);
    }

    public function testAMissingReferenceWritesNothing(): void
    {
        [$token, , $project] = $this->game();
        $gone = '00000000-0000-4000-8000-000000000000';
        $this->upload($token, $project['id'], 'Broken.mat', "{\"map\":\"asset://$gone\"}", 'Materials/', 'text', 'text/plain');

        $this->command->execute(['project' => $project['id'], 'template' => 'my-game']);
        self::assertSame(Command::FAILURE, $this->command->getStatusCode());
        self::assertStringContainsString($gone, $this->command->getDisplay());
        self::assertDirectoryDoesNotExist($this->root.'/my-game');
    }

    /** A project with a model, a scene, a script and its bundle: [token, user, project, scene id, model id]. */
    private function game(): array
    {
        [$token, $user] = $this->signUp();
        $project = $this->createProject($token);
        $model = $this->upload($token, $project['id'], 'Big pin (1).dae', '<COLLADA/>', 'Models/', 'model', 'model/vnd.collada+xml')['id'];
        $scene = $this->upload($token, $project['id'], 'Level 1.scene', '{}', 'Scenes/', 'scene', 'application/json')['id'];
        $this->json('PUT', "/api/projects/{$project['id']}/assets/$scene/text", ['text' => '{"mesh":"asset:\/\/'.$model.'#mesh/0","next":"asset://'.strtoupper($scene).'"}'], $token);
        $this->upload($token, $project['id'], 'pin.ts', "const PIN = `asset://$model`;", 'Scripts/', 'code', 'text/plain');
        $this->upload($token, $project['id'], 'scripts.js', 'compiled', 'Build/', 'code', 'application/javascript');

        return [$token, $user, $project, $scene, $model];
    }

    /** A project made from a template of this test's folder: its id and start scene. */
    private function seed(array $user, string $template): array
    {
        $container = static::getContainer();
        $em = $container->get(EntityManagerInterface::class);
        $projects = new ProjectService(
            $em,
            $container->get(ProjectRepository::class),
            $this->templates,
            $container->get(StoragePaths::class),
            $container->get(ThumbnailService::class),
            $container->get(\App\Service\QuotaService::class),
        );
        $project = $projects->create($em->find(User::class, $user['id']), 'Copy', null, 'development', '1.0.0', $template);

        return ['id' => $project->getId(), 'startScene' => $project->getSettings()['startScene']];
    }
}
