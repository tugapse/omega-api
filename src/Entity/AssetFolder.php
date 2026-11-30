<?php

namespace App\Entity;

use App\Repository\AssetFolderRepository;
use App\Util\Timestamp;
use Doctrine\ORM\Mapping as ORM;
use Symfony\Component\Uid\Uuid;

/**
 * A folder the user created in the Asset Explorer. Folders that hold files
 * also exist implicitly through the files' paths; a row keeps a folder
 * visible while it is empty.
 */
#[ORM\Entity(repositoryClass: AssetFolderRepository::class)]
#[ORM\Table(name: 'AssetFolders')]
#[ORM\UniqueConstraint(name: 'IX_AssetFolders_ProjectId_Path', columns: ['ProjectId', 'Path'])]
class AssetFolder
{
    #[ORM\Id]
    #[ORM\Column(name: 'Id', length: 36)]
    private string $id;

    #[ORM\ManyToOne(targetEntity: Project::class)]
    #[ORM\JoinColumn(name: 'ProjectId', referencedColumnName: 'Id', nullable: false, onDelete: 'CASCADE')]
    private Project $project;

    #[ORM\Column(name: 'Path', length: 700)]
    private string $path;

    #[ORM\Column(name: 'CreatedAt', length: 40)]
    private string $createdAt;

    public function __construct(Project $project, string $path)
    {
        $this->id = Uuid::v4()->toRfc4122();
        $this->project = $project;
        $this->path = $path;
        $this->createdAt = Timestamp::now();
    }

    public function getId(): string
    {
        return $this->id;
    }

    public function getPath(): string
    {
        return $this->path;
    }

    public function setPath(string $path): void
    {
        $this->path = $path;
    }
}
