<?php

namespace App\Entity;

use App\Util\Timestamp;
use Doctrine\ORM\Mapping as ORM;

/** Table "Settings": what an admin changed in the backoffice, by name. Read it through App\Service\Settings. */
#[ORM\Entity]
#[ORM\Table(name: 'Settings')]
class Setting
{
    #[ORM\Id]
    #[ORM\Column(name: 'Name', length: 190)]
    private string $name;

    #[ORM\Column(name: 'Value', type: 'text')]
    private string $value;

    #[ORM\Column(name: 'UpdatedAt', length: 40)]
    private string $updatedAt;

    public function __construct(string $name, string $value)
    {
        $this->name = $name;
        $this->setValue($value);
    }

    public function getName(): string
    {
        return $this->name;
    }

    public function getValue(): string
    {
        return $this->value;
    }

    public function setValue(string $value): void
    {
        $this->value = $value;
        $this->updatedAt = Timestamp::now();
    }
}
