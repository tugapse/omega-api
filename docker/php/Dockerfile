# PHP-FPM for local development. Same PHP version as production (Hostinger: 8.5).
FROM php:8.5-fpm

WORKDIR /var/www/html

RUN apt-get update && apt-get install -y --no-install-recommends git unzip libzip-dev \
    && docker-php-ext-install pdo_mysql zip \
    && rm -rf /var/lib/apt/lists/*

# Same upload limits as the nginx vhost (client_max_body_size 100m).
RUN { echo 'upload_max_filesize=100M'; echo 'post_max_size=110M'; echo 'memory_limit=256M'; } > /usr/local/etc/php/conf.d/omega.ini

COPY --from=composer:2 /usr/bin/composer /usr/bin/composer

# Runs as uid 1000 so files written into the mounted storage stay yours.
RUN groupadd -g 1000 www && useradd -u 1000 -ms /bin/bash -g www www
USER www

EXPOSE 9000
CMD ["php-fpm"]
