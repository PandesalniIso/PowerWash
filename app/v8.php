<?php
declare(strict_types=1);

use Brick\Money\Money;
use Brick\Math\RoundingMode;
use libphonenumber\PhoneNumberFormat;
use libphonenumber\PhoneNumberUtil;
use libphonenumber\NumberParseException;
use Symfony\Component\Cache\Adapter\FilesystemAdapter;
use Symfony\Component\Lock\LockFactory;
use Symfony\Component\Lock\Store\FlockStore;
use Symfony\Component\RateLimiter\RateLimiterFactory;
use Symfony\Component\RateLimiter\Storage\CacheStorage;
use Symfony\Component\Validator\Constraints as Assert;
use Symfony\Component\Validator\Validation;

function pw_pesos($amount): Money {
    need(is_numeric($amount) && is_finite((float)$amount) && (float)$amount >= 0, 'Invalid peso amount.');
    return Money::of((string)$amount, 'PHP', null, RoundingMode::HalfUp);
}

function pw_phone(string $value): ?string {
    if (!preg_match('/^[+0-9 ().-]{7,40}$/D', $value)) return null;
    $util = PhoneNumberUtil::getInstance();
    try {
        $parsed = $util->parse($value, 'PH');
        if (!$util->isValidNumber($parsed)) return null;
        $e164 = $util->format($parsed, PhoneNumberFormat::E164);
        return str_starts_with($e164, '+63') ? '0'.substr($e164, 3) : $e164;
    } catch (NumberParseException $error) {
        return null;
    }
}

function pw_email_valid(string $value): bool {
    static $validator;
    $validator ??= Validation::createValidator();
    return $value !== '' && count($validator->validate($value, new Assert\Email(mode: 'html5'))) === 0;
}

function pw_limit(string $action, string $identity, int $maximum): void {
    $path = PW_ROOT.'/storage/limits';
    if (!is_dir($path) && !@mkdir($path, 0700, true) && !is_dir($path)) fail(503, 'Request limiter unavailable.');
    $factory = new RateLimiterFactory(
        ['id'=>$action, 'policy'=>'fixed_window', 'limit'=>$maximum, 'interval'=>'15 minutes'],
        new CacheStorage(new FilesystemAdapter('requests', 0, $path)),
        new LockFactory(new FlockStore($path))
    );
    $result = $factory->create(hash('sha256', $identity))->consume();
    need($result->isAccepted(), 'Too many requests. Try again later.', 429);
}
