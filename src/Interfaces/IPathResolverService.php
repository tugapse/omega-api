<?php

namespace App\Interfaces;

interface IPathResolverService
{
    public function resolveStorageRoot(string $defaultFallbackSubfolder = ''): string;
}