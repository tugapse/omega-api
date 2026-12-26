<?php

namespace App\Service;

use App\Entity\Setting;
use Doctrine\ORM\EntityManagerInterface;

/** The settings an admin changed, as text by name. There are few: they are read together, once per request. */
class Settings
{
    /** @var array<string, string>|null */
    private ?array $values = null;

    public function __construct(private readonly EntityManagerInterface $em)
    {
    }

    public function get(string $name): ?string
    {
        return $this->values()[$name] ?? null;
    }

    /** Null removes it. */
    public function set(string $name, ?string $value): void
    {
        $row = $this->em->find(Setting::class, $name);
        if ($value === null) {
            if ($row !== null) {
                $this->em->remove($row);
            }
        } elseif ($row !== null) {
            $row->setValue($value);
        } else {
            $this->em->persist(new Setting($name, $value));
        }
        $this->em->flush();
        $this->values = null;
    }

    /** @return array<string, string> */
    private function values(): array
    {
        return $this->values ??= array_column(
            $this->em->createQuery('SELECT s.name, s.value FROM App\Entity\Setting s')->getArrayResult(),
            'value',
            'name',
        );
    }
}
