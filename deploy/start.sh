#!/bin/sh
set -eu
: "${APP_KEY:?Set APP_KEY in Render Environment}"
mkdir -p storage/framework/cache/data storage/framework/sessions storage/framework/views storage/logs bootstrap/cache
php artisan config:cache
php artisan migrate --force
php artisan db:seed --force
php artisan view:cache
chown -R www-data:www-data storage bootstrap/cache
exec apache2-foreground
