<?php

use Symfony\Component\Dotenv\Dotenv;

require dirname(__DIR__).'/vendor/autoload.php';

// A fresh storage root per run, so tests never touch ~/omega-storage.
$storage = sys_get_temp_dir().'/omega-api-test-'.getmypid();
$_SERVER['OMEGA_PROJECTS_STORAGE_ROOT'] = $_ENV['OMEGA_PROJECTS_STORAGE_ROOT'] = $storage;
putenv('OMEGA_PROJECTS_STORAGE_ROOT='.$storage);
register_shutdown_function(static function () use ($storage) {
    if (is_dir($storage)) {
        exec('rm -rf '.escapeshellarg($storage));
    }
});

(new Dotenv())->bootEnv(dirname(__DIR__).'/.env');
